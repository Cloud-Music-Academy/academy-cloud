import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendFeeReminder } from "@/lib/reminders";
import { addDays, todayISO } from "@/lib/format";

const REMIND_EVERY_DAYS = 3;
const MAX_PER_RUN = 200;

function authorized(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/**
 * Daily job (Vercel Cron sends `Authorization: Bearer $CRON_SECRET`):
 *  1. expire stale makeup credits
 *  2. WhatsApp fee reminders — invoices due within 3 days or overdue, at most
 *     once every 3 days per invoice.
 */
export async function GET(request: NextRequest) {
  if (!authorized(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const db = createAdminClient();
  const { data: expired } = await db.rpc("expire_makeup_credits");

  const today = todayISO();
  const cutoff = new Date(Date.now() - REMIND_EVERY_DAYS * 86_400_000).toISOString();
  const { data: invoices, error } = await db
    .from("invoices")
    .select("id")
    .in("status", ["issued", "partially_paid"])
    .lte("due_date", addDays(today, 3))
    .or(`last_reminded_at.is.null,last_reminded_at.lt.${cutoff}`)
    .order("due_date")
    .limit(MAX_PER_RUN);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const tally = { sent: 0, skipped: 0, failed: 0 };
  for (const inv of invoices) {
    try {
      tally[(await sendFeeReminder(db, inv.id, { quiet: true })).status]++;
    } catch (e) {
      console.error(`[cron] reminder for invoice ${inv.id} failed`, e);
      tally.failed++;
    }
  }
  return NextResponse.json({ ok: true, creditsExpired: expired ?? 0, reminders: tally });
}
