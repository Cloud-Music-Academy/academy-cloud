import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

const API = "https://api.razorpay.com/v1";

export function razorpayConfigured() {
  return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
}

export type PaymentLink = { id: string; short_url: string };

function authHeader() {
  return `Basic ${Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString("base64")}`;
}

/** Cancel a link so it can no longer be paid (invoice voided, or amount due changed). */
export async function cancelPaymentLink(linkId: string): Promise<void> {
  if (!razorpayConfigured() || linkId.startsWith("plink_dev_")) return;
  const res = await fetch(`${API}/payment_links/${linkId}/cancel`, {
    method: "POST",
    headers: { Authorization: authHeader() },
    cache: "no-store",
  });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(`Razorpay: ${body?.error?.description ?? res.statusText}`);
  }
}

/**
 * Create a Razorpay Payment Link for the amount currently due on an invoice.
 * The invoice is matched back in the webhook by link id (and notes.invoice_id).
 * Docs: https://razorpay.com/docs/api/payments/payment-links/create-standard/
 */
export async function createPaymentLink(input: {
  invoiceId: string;
  academyId: string;
  amountPaise: number;
  description: string;
  customer: { name: string; contact?: string | null; email?: string | null };
}): Promise<PaymentLink> {
  if (!razorpayConfigured()) {
    // Dev mode: a fake link so the flow can be exercised without credentials.
    return { id: `plink_dev_${input.invoiceId.slice(0, 8)}`, short_url: `https://rzp.io/dev/${input.invoiceId.slice(0, 8)}` };
  }
  const res = await fetch(`${API}/payment_links`, {
    method: "POST",
    headers: { Authorization: authHeader(), "Content-Type": "application/json" },
    body: JSON.stringify({
      amount: input.amountPaise,
      currency: "INR",
      accept_partial: false,
      description: input.description.slice(0, 2048),
      // Must be unique per link and ≤ 40 chars; an invoice can get a fresh link after a part-payment.
      reference_id: `${input.invoiceId.replace(/-/g, "").slice(0, 24)}-${Date.now().toString(36)}`,
      customer: {
        name: input.customer.name,
        ...(input.customer.contact ? { contact: input.customer.contact } : {}),
        ...(input.customer.email ? { email: input.customer.email } : {}),
      },
      // We send our own WhatsApp reminders; keep Razorpay's SMS/email off to avoid double messages.
      notify: { sms: false, email: false },
      reminder_enable: false,
      notes: { invoice_id: input.invoiceId, academy_id: input.academyId },
    }),
    cache: "no-store",
  });
  const body = await res.json();
  if (!res.ok) throw new Error(`Razorpay: ${body?.error?.description ?? res.statusText}`);
  return { id: body.id, short_url: body.short_url };
}

/** Verify X-Razorpay-Signature: HMAC-SHA256 of the raw body with the webhook secret. */
export function verifyWebhookSignature(rawBody: string, signature: string | null): boolean {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret || !signature) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}
