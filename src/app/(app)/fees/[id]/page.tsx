import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/dal";
import { formatDate, formatINR, formatTime, todayISO } from "@/lib/format";
import { razorpayConfigured } from "@/lib/integrations/razorpay";
import { whatsappConfigured } from "@/lib/integrations/whatsapp";
import { Badge, Empty, InvoiceStatus, PageHeader } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/form";
import { createLink, recordPayment, remind, voidInvoice } from "../actions";

export const metadata: Metadata = { title: "Invoice" };

export default async function InvoicePage({ params }: PageProps<"/fees/[id]">) {
  const { id } = await params;
  const { supabase, academy } = await requireStaff();
  const tz = academy.timezone;
  const today = todayISO(tz);

  const { data: inv } = await supabase
    .from("invoices")
    .select("*, student:students(id, name, guardian:guardians(name, phone, whatsapp_opt_in))")
    .eq("id", id).eq("academy_id", academy.id).maybeSingle();
  if (!inv) notFound();

  const [{ data: payments }, { data: messages }] = await Promise.all([
    supabase.from("payments").select("id, amount_paise, method, provider_ref, paid_at, notes").eq("invoice_id", id).order("paid_at"),
    supabase.from("message_log").select("id, status, to_phone, error, created_at").eq("invoice_id", id).order("created_at", { ascending: false }).limit(5),
  ]);
  const due = inv.total_paise - inv.paid_paise;
  const open = inv.status === "issued" || inv.status === "partially_paid";

  return (
    <>
      <PageHeader
        title={`Invoice ${inv.number}`}
        subtitle={<><Link className="link" href={`/students/${inv.student?.id}`}>{inv.student?.name}</Link> · issued {formatDate(inv.issue_date)} · due {formatDate(inv.due_date)} <InvoiceStatus status={inv.status} dueDate={inv.due_date} today={today} /></>}
        actions={<Link href="/fees" className="btn">← Fees</Link>}
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <section className="card">
            <div className="text-sm text-zinc-600">{inv.description}</div>
            <dl className="mt-4 space-y-1 text-sm">
              <div className="flex justify-between"><dt className="text-zinc-500">Fee</dt><dd className="tabular-nums">{formatINR(inv.subtotal_paise)}</dd></div>
              {inv.tax_paise > 0 && <div className="flex justify-between"><dt className="text-zinc-500">GST</dt><dd className="tabular-nums">{formatINR(inv.tax_paise)}</dd></div>}
              <div className="flex justify-between border-t border-zinc-100 pt-1 font-medium"><dt>Total</dt><dd className="tabular-nums">{formatINR(inv.total_paise)}</dd></div>
              <div className="flex justify-between"><dt className="text-zinc-500">Paid</dt><dd className="tabular-nums">{formatINR(inv.paid_paise)}</dd></div>
              <div className="flex justify-between text-base font-semibold"><dt>Balance</dt><dd className="tabular-nums">{inv.status === "void" ? "—" : formatINR(due)}</dd></div>
            </dl>
          </section>

          <section className="card">
            <h2 className="mb-3 font-semibold">Payments</h2>
            {!payments?.length ? <Empty>No payments yet.</Empty> : (
              <table className="table">
                <thead><tr><th>Date</th><th>Method</th><th>Reference</th><th className="text-right">Amount</th></tr></thead>
                <tbody>
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td>{formatDate(p.paid_at, tz)}</td>
                      <td>{p.method.replace("_", " ")}</td>
                      <td className="text-zinc-600">{p.provider_ref ?? p.notes ?? "—"}</td>
                      <td className="text-right tabular-nums">{formatINR(p.amount_paise)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          {!!messages?.length && (
            <section className="card">
              <h2 className="mb-3 font-semibold">Reminder history</h2>
              <ul className="space-y-1 text-sm">
                {messages.map((m) => (
                  <li key={m.id} className="flex flex-wrap items-center gap-2">
                    <Badge tone={m.status === "sent" ? "green" : m.status === "failed" ? "red" : "gray"}>{m.status}</Badge>
                    <span className="text-zinc-600">{formatDate(m.created_at, tz)} {formatTime(m.created_at, tz)} → {m.to_phone}</span>
                    {m.error && <span className="text-xs text-zinc-500">{m.error}</span>}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        {open && (
          <aside className="space-y-6">
            <section className="card">
              <h2 className="mb-3 font-semibold">Record a payment</h2>
              <ActionForm action={recordPayment.bind(null, inv.id)} resetOnSuccess className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <label className="block"><span className="label">Amount (₹)</span><input className="input" name="amount" inputMode="decimal" defaultValue={due / 100} required /></label>
                  <label className="block"><span className="label">Method</span>
                    <select className="input" name="method"><option value="upi">UPI</option><option value="cash">Cash</option><option value="bank_transfer">Bank transfer</option><option value="card">Card</option><option value="other">Other</option></select>
                  </label>
                </div>
                <label className="block"><span className="label">Paid on</span><input className="input" type="date" name="paid_on" defaultValue={today} max={today} /></label>
                <label className="block"><span className="label">Reference (UPI ref / receipt no.)</span><input className="input" name="reference" /></label>
                <SubmitButton className="btn btn-primary w-full">Record payment</SubmitButton>
              </ActionForm>
            </section>

            <section className="card space-y-3">
              <h2 className="font-semibold">Collect online</h2>
              {inv.payment_link_url ? (
                <p className="break-all text-sm"><a className="link" href={inv.payment_link_url} target="_blank" rel="noreferrer">{inv.payment_link_url}</a></p>
              ) : (
                <ActionForm action={createLink.bind(null, inv.id)}><SubmitButton className="btn w-full" pendingText="Creating…">Create payment link</SubmitButton></ActionForm>
              )}
              <ActionForm action={remind.bind(null, inv.id)}><SubmitButton className="btn w-full" pendingText="Sending…">Send WhatsApp reminder</SubmitButton></ActionForm>
              <p className="text-xs text-zinc-500">
                {inv.last_reminded_at ? `Last reminded ${formatDate(inv.last_reminded_at, tz)}. ` : ""}
                {!razorpayConfigured() && "Razorpay keys aren't set, so links are placeholders. "}
                {!whatsappConfigured() && "WhatsApp isn't connected, so reminders are logged but not sent."}
              </p>
            </section>

            {inv.paid_paise === 0 && (
              <section className="card">
                <ActionForm action={voidInvoice.bind(null, inv.id)}><SubmitButton className="btn w-full text-red-600" pendingText="Voiding…">Void invoice</SubmitButton></ActionForm>
              </section>
            )}
          </aside>
        )}
      </div>
    </>
  );
}
