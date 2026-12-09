import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyWebhookSignature } from "@/lib/integrations/razorpay";

/**
 * Razorpay webhook. Subscribe to `payment_link.paid`.
 * Authenticated by HMAC signature; uses the service-role client because there
 * is no signed-in user. Idempotent: (method, provider_ref) is unique on payments,
 * so Razorpay's retries can't double-record a payment.
 */
export async function POST(request: NextRequest) {
  const raw = await request.text();
  if (!verifyWebhookSignature(raw, request.headers.get("x-razorpay-signature"))) {
    return NextResponse.json({ error: "invalid signature" }, { status: 401 });
  }

  let event: {
    event?: string;
    payload?: {
      payment_link?: { entity?: { id?: string } };
      payment?: { entity?: { id?: string; amount?: number; currency?: string; created_at?: number } };
    };
  };
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "bad json" }, { status: 400 });
  }
  if (event.event !== "payment_link.paid") return NextResponse.json({ ok: true, ignored: event.event ?? null });

  const linkId = event.payload?.payment_link?.entity?.id;
  const payment = event.payload?.payment?.entity;
  if (!linkId || !payment?.id || !Number.isInteger(payment.amount) || payment.amount! <= 0 || payment.currency !== "INR") {
    return NextResponse.json({ error: "malformed payload" }, { status: 400 });
  }

  const db = createAdminClient();
  const { data: invoice, error: findErr } = await db
    .from("invoices").select("id, academy_id").eq("payment_link_id", linkId).maybeSingle();
  if (findErr) return NextResponse.json({ error: "lookup failed" }, { status: 500 }); // Razorpay will retry
  if (!invoice) {
    console.warn(`[razorpay] payment ${payment.id} for unknown link ${linkId}`);
    return NextResponse.json({ ok: true, unmatched: true });
  }

  const { error } = await db.from("payments").insert({
    academy_id: invoice.academy_id,
    invoice_id: invoice.id,
    amount_paise: payment.amount!,
    method: "razorpay",
    provider_ref: payment.id,
    paid_at: payment.created_at ? new Date(payment.created_at * 1000).toISOString() : new Date().toISOString(),
  });
  if (error && error.code !== "23505") return NextResponse.json({ error: "insert failed" }, { status: 500 });
  return NextResponse.json({ ok: true, duplicate: error?.code === "23505" });
}
