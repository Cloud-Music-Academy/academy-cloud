import type { Metadata } from "next";
import { requireStaff } from "@/lib/dal";
import { razorpayConfigured } from "@/lib/integrations/razorpay";
import { whatsappConfigured } from "@/lib/integrations/whatsapp";
import { FEE_REMINDER_TEMPLATE } from "@/lib/reminders";
import { Badge, PageHeader } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/form";
import { updateAcademy } from "./actions";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { academy } = await requireStaff();
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  return (
    <>
      <PageHeader title="Settings" />
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-3 font-semibold">Academy</h2>
          <ActionForm action={updateAcademy} className="space-y-3">
            <label className="block"><span className="label">Name</span><input className="input" name="name" defaultValue={academy.name} required /></label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block"><span className="label">City</span><input className="input" name="city" defaultValue={academy.city ?? ""} /></label>
              <label className="block"><span className="label">Phone</span><input className="input" name="phone" defaultValue={academy.phone ?? ""} /></label>
            </div>
            <label className="block"><span className="label">Email</span><input className="input" type="email" name="email" defaultValue={academy.email ?? ""} /></label>
            <label className="block"><span className="label">Address (shown on invoices)</span><textarea className="input" name="address" rows={2} defaultValue={academy.address ?? ""} /></label>
            <label className="block"><span className="label">GSTIN (optional)</span><input className="input" name="gstin" defaultValue={academy.gstin ?? ""} /></label>
            <div className="grid grid-cols-3 gap-2">
              <label className="block"><span className="label">Invoice prefix</span><input className="input" name="invoice_prefix" defaultValue={academy.invoice_prefix} /></label>
              <label className="block"><span className="label">Fees due on day</span><input className="input" type="number" name="invoice_due_day" min={1} max={28} defaultValue={academy.invoice_due_day} /></label>
              <label className="block"><span className="label">Makeup valid (days)</span><input className="input" type="number" name="makeup_credit_validity_days" min={1} max={365} defaultValue={academy.makeup_credit_validity_days} /></label>
            </div>
            <SubmitButton>Save settings</SubmitButton>
          </ActionForm>
        </section>

        <section className="card h-fit space-y-4 text-sm">
          <h2 className="font-semibold">Integrations</h2>
          <div>
            <div className="flex items-center gap-2 font-medium">Razorpay <Badge tone={razorpayConfigured() ? "green" : "amber"}>{razorpayConfigured() ? "connected" : "not set up"}</Badge></div>
            <p className="mt-1 text-zinc-600">Payment links for invoices; payments are recorded automatically by webhook.</p>
            <p className="mt-1 text-xs text-zinc-500">Webhook URL: <code>{site}/api/webhooks/razorpay</code> · event <code>payment_link.paid</code></p>
          </div>
          <div>
            <div className="flex items-center gap-2 font-medium">WhatsApp <Badge tone={whatsappConfigured() ? "green" : "amber"}>{whatsappConfigured() ? "connected" : "not set up"}</Badge></div>
            <p className="mt-1 text-zinc-600">Fee reminders go to guardians who have opted in, 3 days before the due date and every 3 days once overdue.</p>
            <p className="mt-1 text-xs text-zinc-500">Approved template name: <code>{FEE_REMINDER_TEMPLATE}</code></p>
          </div>
          <p className="text-xs text-zinc-500">These are configured with environment variables on the server — see the README.</p>
        </section>
      </div>
    </>
  );
}
