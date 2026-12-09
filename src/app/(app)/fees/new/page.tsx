import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/lib/dal";
import { addDays, todayISO } from "@/lib/format";
import { PageHeader } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/form";
import { createOneOffInvoice } from "../actions";

export const metadata: Metadata = { title: "New invoice" };

export default async function NewInvoicePage({ searchParams }: PageProps<"/fees/new">) {
  const { supabase, academy } = await requireStaff();
  const sp = await searchParams;
  const preselect = typeof sp.student === "string" ? sp.student : "";
  const { data: students } = await supabase.from("students").select("id, name").eq("academy_id", academy.id).neq("status", "left").order("name");

  return (
    <>
      <PageHeader title="One-off invoice" subtitle="Admission fee, exam fee, books, instrument hire…" actions={<Link href="/fees" className="btn">← Fees</Link>} />
      <div className="card max-w-md">
        <ActionForm action={createOneOffInvoice} className="space-y-3">
          <label className="block"><span className="label">Student *</span>
            <select className="input" name="student_id" required defaultValue={preselect}>
              <option value="" disabled>Choose…</option>
              {students?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          <label className="block"><span className="label">Description *</span><input className="input" name="description" placeholder="Trinity Grade 3 exam fee" required /></label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block"><span className="label">Amount (₹) *</span><input className="input" name="amount" inputMode="decimal" required /></label>
            <label className="block"><span className="label">GST %</span><input className="input" name="gst_rate" type="number" min={0} max={28} step="0.01" defaultValue={0} /></label>
          </div>
          <label className="block"><span className="label">Due date *</span><input className="input" type="date" name="due_date" defaultValue={addDays(todayISO(academy.timezone), 7)} required /></label>
          <SubmitButton>Create invoice</SubmitButton>
        </ActionForm>
      </div>
    </>
  );
}
