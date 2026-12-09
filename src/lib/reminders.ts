import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { cancelPaymentLink, createPaymentLink } from "@/lib/integrations/razorpay";
import { sendWhatsAppTemplate } from "@/lib/integrations/whatsapp";
import { formatDate, formatINR } from "@/lib/format";

type DB = SupabaseClient<Database>;

export const FEE_REMINDER_TEMPLATE = process.env.WHATSAPP_TEMPLATE_FEE_REMINDER ?? "fee_reminder";

/** Make sure an unpaid invoice has a Razorpay payment link; returns the URL. */
export async function ensurePaymentLink(db: DB, invoiceId: string): Promise<string | null> {
  const { data: inv, error } = await db
    .from("invoices")
    .select("id, academy_id, description, total_paise, paid_paise, status, payment_link_url, student:students(name, phone, email, guardian:guardians(name, phone, email))")
    .eq("id", invoiceId)
    .single();
  if (error) throw error;
  if (inv.payment_link_url) return inv.payment_link_url;
  const due = inv.total_paise - inv.paid_paise;
  if (due <= 0 || inv.status === "void") return null;

  const g = inv.student?.guardian;
  const link = await createPaymentLink({
    invoiceId: inv.id,
    academyId: inv.academy_id,
    amountPaise: due,
    description: inv.description,
    customer: {
      name: g?.name ?? inv.student?.name ?? "Student",
      contact: g?.phone ?? inv.student?.phone,
      email: g?.email ?? inv.student?.email,
    },
  });
  const { error: upErr } = await db
    .from("invoices")
    .update({ payment_link_id: link.id, payment_link_url: link.short_url })
    .eq("id", inv.id);
  if (upErr) throw upErr;
  return link.short_url;
}

/**
 * Cancel and forget an invoice's payment link. Call whenever the amount due
 * changes outside Razorpay (manual payment, void) so nobody pays a stale amount.
 */
export async function invalidatePaymentLink(db: DB, invoiceId: string): Promise<void> {
  const { data: inv } = await db.from("invoices").select("payment_link_id").eq("id", invoiceId).maybeSingle();
  if (!inv?.payment_link_id) return;
  await cancelPaymentLink(inv.payment_link_id);
  await db.from("invoices").update({ payment_link_id: null, payment_link_url: null }).eq("id", invoiceId);
}

export type ReminderOutcome = { status: "sent" | "skipped" | "failed"; detail: string };

/**
 * Send a WhatsApp fee reminder for one invoice and log it. Recipient is the
 * guardian when they've opted in, otherwise the (adult) student if opted in.
 */
export async function sendFeeReminder(db: DB, invoiceId: string, opts: { quiet?: boolean } = {}): Promise<ReminderOutcome> {
  const { data: inv, error } = await db
    .from("invoices")
    .select("id, academy_id, number, description, due_date, total_paise, paid_paise, status, student_id, academy:academies(name), student:students(name, phone, whatsapp_opt_in, guardian:guardians(name, phone, whatsapp_opt_in))")
    .eq("id", invoiceId)
    .single();
  if (error) throw error;
  if (inv.status === "paid" || inv.status === "void") return { status: "skipped", detail: `Invoice is ${inv.status}` };

  const s = inv.student;
  const g = s?.guardian;
  const to = g?.whatsapp_opt_in && g.phone ? g.phone : s?.whatsapp_opt_in && s.phone ? s.phone : null;
  const recipientName = to && g?.whatsapp_opt_in && g.phone ? g.name : s?.name ?? "";

  const log = async (status: "sent" | "skipped" | "failed", extra: { error?: string; providerMessageId?: string; payload?: Record<string, unknown> }) => {
    await db.from("message_log").insert({
      academy_id: inv.academy_id,
      channel: "whatsapp",
      to_phone: to ?? "—",
      template: FEE_REMINDER_TEMPLATE,
      payload: (extra.payload ?? {}) as Database["public"]["Tables"]["message_log"]["Insert"]["payload"],
      status,
      error: extra.error ?? null,
      provider_message_id: extra.providerMessageId ?? null,
      student_id: inv.student_id,
      invoice_id: inv.id,
      sent_at: status === "sent" ? new Date().toISOString() : null,
    });
  };

  if (!to) {
    const detail = "No guardian/student phone with WhatsApp opt-in";
    // The daily job passes quiet so it doesn't log the same skip every day.
    if (!opts.quiet) await log("skipped", { error: detail });
    return { status: "skipped", detail };
  }

  const link = await ensurePaymentLink(db, inv.id);
  // Template body: Hi {{1}}, a fee of {{2}} for {{3}} ({{4}}) at {{5}} is due on {{6}}. Pay: {{7}}
  const params = [
    recipientName,
    formatINR(inv.total_paise - inv.paid_paise),
    s?.name ?? "",
    inv.description,
    inv.academy?.name ?? "",
    formatDate(inv.due_date),
    link ?? "Contact the academy",
  ];
  const result = await sendWhatsAppTemplate({ to, template: FEE_REMINDER_TEMPLATE, bodyParams: params });

  if (result.status === "sent") {
    await log("sent", { providerMessageId: result.providerMessageId, payload: { params } });
  } else {
    await log(result.status, { error: result.error, payload: { params } });
  }
  if (result.status !== "failed") {
    await db.from("invoices").update({ last_reminded_at: new Date().toISOString() }).eq("id", inv.id);
  }
  return { status: result.status, detail: result.status === "sent" ? `Sent to ${to}` : result.error };
}
