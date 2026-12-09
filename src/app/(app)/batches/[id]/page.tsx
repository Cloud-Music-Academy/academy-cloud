import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/dal";
import { WEEKDAYS, formatDate, formatINR, formatTime, todayISO } from "@/lib/format";
import { Badge, Empty, PageHeader } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/form";
import { SlotFields } from "@/components/slot-fields";
import { addSlot, endEnrollment, enrollStudent, removeSlot } from "../actions";

export const metadata: Metadata = { title: "Batch" };

export default async function BatchPage({ params }: PageProps<"/batches/[id]">) {
  const { id } = await params;
  const { supabase, academy } = await requireStaff();
  const tz = academy.timezone;

  const { data: b } = await supabase
    .from("batches")
    .select("*, course:courses(name, duration_min), teacher:teachers(name), slots:batch_slots(id, weekday, start_time, duration_min)")
    .eq("id", id).eq("academy_id", academy.id).maybeSingle();
  if (!b) notFound();

  const [{ data: roster }, { data: students }, { data: plans }, { data: upcoming }] = await Promise.all([
    supabase.from("enrollments").select("id, start_date, student:students(id, name, phone), plan:fee_plans(name, amount_paise)")
      .eq("batch_id", id).eq("status", "active").order("start_date"),
    supabase.from("students").select("id, name").eq("academy_id", academy.id).eq("status", "active").order("name"),
    supabase.from("fee_plans").select("id, name, amount_paise").eq("academy_id", academy.id).eq("active", true).order("name"),
    supabase.from("class_sessions").select("id, starts_at, status").eq("batch_id", id)
      .gte("starts_at", new Date().toISOString()).order("starts_at").limit(8),
  ]);
  const enrolledIds = new Set(roster?.map((r) => r.student?.id));
  const candidates = students?.filter((s) => !enrolledIds.has(s.id)) ?? [];
  const full = b.capacity !== null && (roster?.length ?? 0) >= b.capacity;

  return (
    <>
      <PageHeader
        title={b.name}
        subtitle={`${b.course?.name} · ${b.teacher?.name ?? "No teacher"}${b.room ? ` · ${b.room}` : ""} · ${roster?.length ?? 0}${b.capacity ? `/${b.capacity}` : ""} students`}
        actions={<Link href="/batches" className="btn">← All batches</Link>}
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <section className="card">
          <h2 className="mb-3 font-semibold">Students</h2>
          {!roster?.length ? <Empty>No students enrolled yet.</Empty> : (
            <table className="table">
              <thead><tr><th>Student</th><th>Fee plan</th><th>Since</th><th /></tr></thead>
              <tbody>
                {roster.map((r) => (
                  <tr key={r.id}>
                    <td><Link className="link" href={`/students/${r.student?.id}`}>{r.student?.name}</Link></td>
                    <td className="text-zinc-600">{r.plan ? `${r.plan.name} · ${formatINR(r.plan.amount_paise)}` : <Badge tone="amber">no plan</Badge>}</td>
                    <td className="text-zinc-600">{formatDate(r.start_date)}</td>
                    <td className="text-right"><form action={endEnrollment.bind(null, r.id)}><button className="btn btn-sm">Remove</button></form></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {full ? <p className="mt-4 border-t border-zinc-100 pt-4 text-sm text-zinc-500">This batch is full.</p> : (
            <ActionForm action={enrollStudent} resetOnSuccess className="mt-4 grid gap-2 border-t border-zinc-100 pt-4 sm:grid-cols-4">
              <input type="hidden" name="batch_id" value={b.id} />
              <select name="student_id" className="input sm:col-span-2" required defaultValue="">
                <option value="" disabled>Add student…</option>
                {candidates.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <select name="fee_plan_id" className="input" defaultValue="">
                <option value="">No fee plan</option>
                {plans?.map((p) => <option key={p.id} value={p.id}>{p.name} ({formatINR(p.amount_paise)})</option>)}
              </select>
              <input type="hidden" name="start_date" value={todayISO(tz)} />
              <SubmitButton>Enroll</SubmitButton>
            </ActionForm>
          )}
        </section>

        <aside className="space-y-6">
          <section className="card">
            <h2 className="mb-3 font-semibold">Weekly slots</h2>
            <ul className="mb-4 space-y-2 text-sm">
              {b.slots.sort((x, y) => x.weekday - y.weekday).map((s) => (
                <li key={s.id} className="flex items-center justify-between">
                  <span>{WEEKDAYS[s.weekday]} {s.start_time.slice(0, 5)} · {s.duration_min} min</span>
                  <form action={removeSlot.bind(null, s.id, b.id)}><button className="btn btn-sm">Remove</button></form>
                </li>
              ))}
              {!b.slots.length && <li className="text-zinc-500">No slots.</li>}
            </ul>
            <ActionForm action={addSlot.bind(null, b.id)} resetOnSuccess className="space-y-3 border-t border-zinc-100 pt-3">
              <SlotFields defaultDuration={b.course?.duration_min ?? 60} />
              <SubmitButton className="btn w-full">Add slot</SubmitButton>
            </ActionForm>
          </section>
          <section className="card">
            <h2 className="mb-3 font-semibold">Upcoming classes</h2>
            {!upcoming?.length ? <Empty>Nothing scheduled.</Empty> : (
              <ul className="space-y-1 text-sm">
                {upcoming.map((u) => (
                  <li key={u.id}><Link className="link" href={`/sessions/${u.id}`}>{formatDate(u.starts_at, tz)} · {formatTime(u.starts_at, tz)}</Link>{u.status === "cancelled" && <span className="ml-2 text-xs text-zinc-500">cancelled</span>}</li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </>
  );
}
