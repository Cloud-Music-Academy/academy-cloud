import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/lib/dal";
import { formatINR } from "@/lib/format";
import { Badge, Empty, PageHeader } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/form";
import { createFeePlan, toggleFeePlan } from "../actions";

export const metadata: Metadata = { title: "Fee plans" };

export default async function FeePlansPage() {
  const { supabase, academy } = await requireStaff();
  const { data: plans, error } = await supabase
    .from("fee_plans").select("id, name, amount_paise, billing_cycle, gst_rate, active, enrollments(status)")
    .eq("academy_id", academy.id).order("active", { ascending: false }).order("name");
  if (error) throw error;

  return (
    <>
      <PageHeader title="Fee plans" subtitle="Attach a plan to each enrollment; monthly billing uses it." actions={<Link href="/fees" className="btn">← Fees</Link>} />
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <section className="card p-0">
          {!plans.length ? <Empty>No fee plans yet.</Empty> : (
            <table className="table">
              <thead><tr><th>Plan</th><th className="text-right">Amount</th><th>Cycle</th><th>GST</th><th>Students</th><th /></tr></thead>
              <tbody>
                {plans.map((p) => (
                  <tr key={p.id} className={p.active ? "" : "opacity-60"}>
                    <td className="font-medium">{p.name} {!p.active && <Badge>inactive</Badge>}</td>
                    <td className="text-right tabular-nums">{formatINR(p.amount_paise)}</td>
                    <td>{p.billing_cycle.replace("_", " ")}</td>
                    <td>{Number(p.gst_rate)}%</td>
                    <td className="tabular-nums">{p.enrollments.filter((e) => e.status === "active").length}</td>
                    <td className="text-right"><form action={toggleFeePlan.bind(null, p.id, !p.active)}><button className="btn btn-sm">{p.active ? "Deactivate" : "Activate"}</button></form></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
        <aside className="card h-fit">
          <h2 className="mb-3 font-semibold">New fee plan</h2>
          <ActionForm action={createFeePlan} resetOnSuccess className="space-y-3">
            <label className="block"><span className="label">Name *</span><input className="input" name="name" placeholder="Group class — monthly" required /></label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block"><span className="label">Amount (₹) *</span><input className="input" name="amount" inputMode="decimal" placeholder="2500" required /></label>
              <label className="block"><span className="label">GST %</span><input className="input" name="gst_rate" type="number" min={0} max={28} step="0.01" defaultValue={0} /></label>
            </div>
            <label className="block"><span className="label">Billing cycle</span>
              <select className="input" name="billing_cycle"><option value="monthly">Monthly</option><option value="quarterly">Quarterly</option><option value="one_time">One-time (not auto-billed)</option></select>
            </label>
            <SubmitButton className="btn btn-primary w-full">Add plan</SubmitButton>
          </ActionForm>
        </aside>
      </div>
    </>
  );
}
