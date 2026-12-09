import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAcademy } from "@/lib/dal";
import { formatDate, formatINR, formatTime, todayISO } from "@/lib/format";
import { Badge, Empty, InvoiceStatus, PageHeader } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/form";
import { updateStudent } from "../actions";
import { enrollStudent, endEnrollment } from "../../batches/actions";

export const metadata: Metadata = { title: "Student" };

const ATT_TONE = { present: "green", late: "amber", absent: "red", excused: "blue" } as const;

export default async function StudentPage({ params }: PageProps<"/students/[id]">) {
  const { id } = await params;
  const { supabase, academy, isStaff } = await requireAcademy();
  const today = todayISO(academy.timezone);

  const { data: s } = await supabase
    .from("students")
    .select("*, guardian:guardians(*)")
    .eq("id", id)
    .eq("academy_id", academy.id)
    .maybeSingle();
  if (!s) notFound();

  const [enrollments, attendance, credits, invoices, batches, plans] = await Promise.all([
    supabase.from("enrollments")
      .select("id, status, start_date, end_date, batch:batches(id, name), plan:fee_plans(name, amount_paise, billing_cycle)")
      .eq("student_id", id).order("start_date", { ascending: false }),
    supabase.from("attendance")
      .select("id, status, makeup_credit_id, session:class_sessions(id, starts_at, batch:batches(name))")
      .eq("student_id", id).order("marked_at", { ascending: false }).limit(15),
    supabase.from("makeup_credits")
      .select("id, status, expires_on, reason, source:class_sessions!makeup_credits_source_session_id_fkey(starts_at, batch:batches(name))")
      .eq("student_id", id).order("created_at", { ascending: false }).limit(10),
    isStaff
      ? supabase.from("invoices").select("id, number, description, due_date, total_paise, paid_paise, status")
          .eq("student_id", id).order("issue_date", { ascending: false }).limit(24)
      : Promise.resolve({ data: [] as never[] }),
    isStaff ? supabase.from("batches").select("id, name").eq("academy_id", academy.id).eq("active", true).order("name") : Promise.resolve({ data: [] as never[] }),
    isStaff ? supabase.from("fee_plans").select("id, name, amount_paise, billing_cycle").eq("academy_id", academy.id).eq("active", true).order("name") : Promise.resolve({ data: [] as never[] }),
  ]);

  const due = (invoices.data ?? []).filter((i) => i.status === "issued" || i.status === "partially_paid")
    .reduce((sum, i) => sum + i.total_paise - i.paid_paise, 0);

  return (
    <>
      <PageHeader
        title={s.name}
        subtitle={<>Joined {formatDate(s.joined_on)} · <Badge tone={s.status === "active" ? "green" : "gray"}>{s.status}</Badge>{isStaff && due > 0 && <> · <span className="font-medium text-red-600">{formatINR(due)} due</span></>}</>}
        actions={<Link href="/students" className="btn">← All students</Link>}
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <section className="card">
            <h2 className="mb-3 font-semibold">Enrollments</h2>
            {!enrollments.data?.length ? <Empty>Not enrolled in any batch.</Empty> : (
              <table className="table">
                <thead><tr><th>Batch</th><th>Fee plan</th><th>Since</th><th>Status</th><th /></tr></thead>
                <tbody>
                  {enrollments.data.map((e) => (
                    <tr key={e.id}>
                      <td><Link className="link" href={`/batches/${e.batch?.id}`}>{e.batch?.name}</Link></td>
                      <td className="text-zinc-600">{e.plan ? `${e.plan.name} · ${formatINR(e.plan.amount_paise)}/${e.plan.billing_cycle === "monthly" ? "mo" : e.plan.billing_cycle}` : "—"}</td>
                      <td className="text-zinc-600">{formatDate(e.start_date)}</td>
                      <td><Badge tone={e.status === "active" ? "green" : "gray"}>{e.status}</Badge></td>
                      <td className="text-right">
                        {isStaff && e.status === "active" && (
                          <form action={endEnrollment.bind(null, e.id)}><button className="btn btn-sm">End</button></form>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {isStaff && (
              <ActionForm action={enrollStudent} resetOnSuccess className="mt-4 grid gap-2 border-t border-zinc-100 pt-4 sm:grid-cols-4">
                <input type="hidden" name="student_id" value={s.id} />
                <select name="batch_id" className="input" required defaultValue="">
                  <option value="" disabled>Batch…</option>
                  {batches.data?.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
                <select name="fee_plan_id" className="input" defaultValue="">
                  <option value="">No fee plan</option>
                  {plans.data?.map((p) => <option key={p.id} value={p.id}>{p.name} ({formatINR(p.amount_paise)})</option>)}
                </select>
                <input type="date" name="start_date" className="input" defaultValue={today} required />
                <SubmitButton>Enroll</SubmitButton>
              </ActionForm>
            )}
          </section>

          {isStaff && (
            <section className="card">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-semibold">Invoices</h2>
                <Link href={`/fees/new?student=${s.id}`} className="btn btn-sm">+ One-off invoice</Link>
              </div>
              {!invoices.data?.length ? <Empty>No invoices yet.</Empty> : (
                <table className="table">
                  <thead><tr><th>Invoice</th><th>Due</th><th className="text-right">Amount</th><th>Status</th></tr></thead>
                  <tbody>
                    {invoices.data.map((i) => (
                      <tr key={i.id}>
                        <td><Link className="link" href={`/fees/${i.id}`}>{i.number}</Link><div className="text-xs text-zinc-500">{i.description}</div></td>
                        <td className="text-zinc-600">{formatDate(i.due_date)}</td>
                        <td className="text-right tabular-nums">{formatINR(i.total_paise)}</td>
                        <td><InvoiceStatus status={i.status} dueDate={i.due_date} today={today} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          )}

          <section className="card">
            <h2 className="mb-3 font-semibold">Recent attendance</h2>
            {!attendance.data?.length ? <Empty>No attendance marked yet.</Empty> : (
              <ul className="divide-y divide-zinc-100">
                {attendance.data.map((a) => (
                  <li key={a.id} className="flex items-center justify-between py-2 text-sm">
                    <Link href={`/sessions/${a.session?.id}`} className="hover:underline">
                      {a.session && `${formatDate(a.session.starts_at, academy.timezone)} ${formatTime(a.session.starts_at, academy.timezone)}`} · {a.session?.batch?.name}
                      {a.makeup_credit_id && <span className="ml-1 text-xs text-zinc-500">(makeup)</span>}
                    </Link>
                    <Badge tone={ATT_TONE[a.status]}>{a.status}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card">
            <h2 className="mb-3 font-semibold">Makeup credits</h2>
            {!credits.data?.length ? <Empty>No makeup credits.</Empty> : (
              <ul className="divide-y divide-zinc-100">
                {credits.data.map((c) => {
                  const expired = c.status === "available" && c.expires_on < today;
                  return (
                    <li key={c.id} className="flex items-center justify-between py-2 text-sm">
                      <span>Missed {c.source?.batch?.name} on {c.source ? formatDate(c.source.starts_at, academy.timezone) : "—"} <span className="text-xs text-zinc-500">· expires {formatDate(c.expires_on)}</span></span>
                      <Badge tone={expired ? "gray" : c.status === "available" ? "blue" : "gray"}>{expired ? "expired" : c.status}</Badge>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        <aside className="space-y-6">
          {s.guardian && (
            <section className="card text-sm">
              <h2 className="mb-2 font-semibold">Guardian</h2>
              <div className="font-medium">{s.guardian.name} {s.guardian.relation && <span className="text-zinc-500">({s.guardian.relation})</span>}</div>
              <div className="text-zinc-600">{s.guardian.phone ?? "No phone"}</div>
              <div className="text-zinc-600">{s.guardian.email ?? ""}</div>
              <div className="mt-2 flex flex-wrap gap-1">
                <Badge tone={s.guardian.whatsapp_opt_in ? "green" : "gray"}>WhatsApp {s.guardian.whatsapp_opt_in ? "on" : "off"}</Badge>
                <Badge tone={s.guardian.consent_at ? "green" : "amber"}>{s.guardian.consent_at ? "Consent recorded" : "No consent"}</Badge>
              </div>
            </section>
          )}
          {isStaff && (
            <section className="card">
              <h2 className="mb-3 font-semibold">Details</h2>
              <ActionForm action={updateStudent.bind(null, s.id)} className="space-y-3">
                <label className="block"><span className="label">Name</span><input className="input" name="name" defaultValue={s.name} required /></label>
                <label className="block"><span className="label">Phone</span><input className="input" name="phone" defaultValue={s.phone ?? ""} /></label>
                <label className="block"><span className="label">Email</span><input className="input" name="email" type="email" defaultValue={s.email ?? ""} /></label>
                <label className="block"><span className="label">Date of birth</span><input className="input" name="dob" type="date" defaultValue={s.dob ?? ""} /></label>
                <label className="block"><span className="label">Status</span>
                  <select className="input" name="status" defaultValue={s.status}>
                    <option value="active">active</option><option value="paused">paused</option><option value="left">left</option>
                  </select>
                </label>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="whatsapp" defaultChecked={s.whatsapp_opt_in} /> Student WhatsApp opt-in</label>
                <label className="block"><span className="label">Notes</span><textarea className="input" name="notes" rows={3} defaultValue={s.notes ?? ""} /></label>
                <SubmitButton className="btn btn-primary w-full">Save</SubmitButton>
              </ActionForm>
            </section>
          )}
        </aside>
      </div>
    </>
  );
}
