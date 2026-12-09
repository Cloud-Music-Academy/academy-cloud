import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/lib/dal";
import { formatDate, formatINR, todayISO } from "@/lib/format";
import { Empty, InvoiceStatus, PageHeader } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/form";
import { generateInvoices } from "./actions";

export const metadata: Metadata = { title: "Fees" };

const FILTERS = [
  { key: "unpaid", label: "Unpaid" },
  { key: "overdue", label: "Overdue" },
  { key: "paid", label: "Paid" },
  { key: "all", label: "All" },
];

export default async function FeesPage({ searchParams }: PageProps<"/fees">) {
  const { supabase, academy } = await requireStaff();
  const sp = await searchParams;
  const filter = FILTERS.some((f) => f.key === sp.filter) ? String(sp.filter) : "unpaid";
  const today = todayISO(academy.timezone);

  let query = supabase
    .from("invoices")
    .select("id, number, description, due_date, total_paise, paid_paise, status, last_reminded_at, student:students(id, name)")
    .eq("academy_id", academy.id)
    .order("due_date", { ascending: filter !== "paid" && filter !== "all" })
    .limit(300);
  if (filter === "unpaid") query = query.in("status", ["issued", "partially_paid"]);
  if (filter === "overdue") query = query.in("status", ["issued", "partially_paid"]).lt("due_date", today);
  if (filter === "paid") query = query.eq("status", "paid");
  const { data: invoices, error } = await query;
  if (error) throw error;

  const totalDue = invoices.filter((i) => i.status === "issued" || i.status === "partially_paid").reduce((s, i) => s + i.total_paise - i.paid_paise, 0);

  return (
    <>
      <PageHeader
        title="Fees"
        subtitle={`${invoices.length} invoices${totalDue ? ` · ${formatINR(totalDue)} to collect` : ""}`}
        actions={<><Link href="/fees/plans" className="btn">Fee plans</Link><Link href="/fees/new" className="btn">+ One-off invoice</Link></>}
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <section className="card p-0">
          <div className="flex gap-1 border-b border-zinc-100 p-3">
            {FILTERS.map((f) => (
              <Link key={f.key} href={`/fees?filter=${f.key}`} className={`rounded-lg px-3 py-1.5 text-sm font-medium ${filter === f.key ? "bg-brand-50 text-brand-700" : "text-zinc-600 hover:bg-zinc-100"}`}>{f.label}</Link>
            ))}
          </div>
          {!invoices.length ? <Empty>No invoices here.</Empty> : (
            <div className="overflow-x-auto">
              <table className="table">
                <thead><tr><th>Invoice</th><th>Student</th><th>Due</th><th className="text-right">Amount</th><th className="text-right">Balance</th><th>Status</th></tr></thead>
                <tbody>
                  {invoices.map((i) => (
                    <tr key={i.id}>
                      <td><Link href={`/fees/${i.id}`} className="link">{i.number}</Link><div className="max-w-56 truncate text-xs text-zinc-500">{i.description}</div></td>
                      <td><Link href={`/students/${i.student?.id}`} className="hover:underline">{i.student?.name}</Link></td>
                      <td className="text-zinc-600">{formatDate(i.due_date)}</td>
                      <td className="text-right tabular-nums">{formatINR(i.total_paise)}</td>
                      <td className="text-right font-medium tabular-nums">{i.status === "void" ? "—" : formatINR(i.total_paise - i.paid_paise)}</td>
                      <td><InvoiceStatus status={i.status} dueDate={i.due_date} today={today} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <aside className="card h-fit">
          <h2 className="mb-1 font-semibold">Monthly billing</h2>
          <p className="mb-3 text-xs text-zinc-500">Creates one invoice per active enrollment that has a monthly or quarterly fee plan. Already-billed students are skipped, so it&apos;s safe to run again.</p>
          <ActionForm action={generateInvoices} className="space-y-3">
            <input type="month" name="month" className="input" defaultValue={today.slice(0, 7)} required />
            <SubmitButton className="btn btn-primary w-full" pendingText="Generating…">Generate invoices</SubmitButton>
          </ActionForm>
        </aside>
      </div>
    </>
  );
}
