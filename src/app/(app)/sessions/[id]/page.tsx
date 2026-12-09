import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAcademy } from "@/lib/dal";
import { dateKey, formatDate, formatDayHeading, formatTime, todayISO } from "@/lib/format";
import { Badge, Empty, PageHeader } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/form";
import { addMakeupStudent, saveAttendance, setSessionStatus } from "../../schedule/actions";

export const metadata: Metadata = { title: "Attendance" };

const OPTIONS = [
  { value: "present", label: "Present", on: "peer-checked:bg-emerald-600 peer-checked:border-emerald-600" },
  { value: "late", label: "Late", on: "peer-checked:bg-amber-500 peer-checked:border-amber-500" },
  { value: "absent", label: "Absent", on: "peer-checked:bg-red-600 peer-checked:border-red-600" },
  { value: "excused", label: "Excused", on: "peer-checked:bg-brand-600 peer-checked:border-brand-600" },
] as const;

export default async function SessionPage({ params }: PageProps<"/sessions/[id]">) {
  const { id } = await params;
  const { supabase, academy, isStaff, user } = await requireAcademy();
  const tz = academy.timezone;

  const { data: session } = await supabase
    .from("class_sessions")
    .select("id, starts_at, ends_at, status, notes, batch_id, batch:batches(name, room), teacher:teachers(name, user_id)")
    .eq("id", id).eq("academy_id", academy.id).maybeSingle();
  if (!session) notFound();

  const sessionDay = dateKey(session.starts_at, tz);
  const [{ data: enrolled }, { data: marks }, { data: credits }] = await Promise.all([
    supabase.from("enrollments").select("student:students(id, name)")
      .eq("batch_id", session.batch_id).eq("status", "active").lte("start_date", sessionDay),
    supabase.from("attendance").select("student_id, status, makeup_credit_id, student:students(id, name)").eq("session_id", id),
    supabase.from("makeup_credits").select("id, expires_on, student:students(id, name)")
      .eq("academy_id", academy.id).eq("status", "available").gte("expires_on", todayISO(tz)).order("expires_on"),
  ]);

  // Register = currently enrolled students + anyone already marked (makeup attendees, past students).
  const markByStudent = new Map(marks?.map((m) => [m.student_id, m]));
  const register = new Map<string, { id: string; name: string; makeup: boolean }>();
  for (const e of enrolled ?? []) if (e.student) register.set(e.student.id, { ...e.student, makeup: false });
  for (const m of marks ?? []) if (m.student) register.set(m.student.id, { ...m.student, makeup: Boolean(m.makeup_credit_id) });
  const rows = [...register.values()].sort((a, b) => a.name.localeCompare(b.name));

  const canMark = isStaff || session.teacher?.user_id === user.id;
  const cancelled = session.status === "cancelled";
  const creditOptions = (credits ?? []).filter((c) => c.student && !register.has(c.student.id));

  return (
    <>
      <PageHeader
        title={session.batch?.name ?? "Class"}
        subtitle={<>{formatDayHeading(session.starts_at, tz)} · {formatTime(session.starts_at, tz)}–{formatTime(session.ends_at, tz)} · {session.teacher?.name ?? "No teacher"} <Badge tone={session.status === "completed" ? "green" : cancelled ? "gray" : "blue"}>{session.status}</Badge></>}
        actions={<Link href={`/schedule?from=${sessionDay}`} className="btn">← Schedule</Link>}
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <section className="card">
          <h2 className="mb-1 font-semibold">Register</h2>
          <p className="mb-3 text-xs text-zinc-500">“Excused” = informed in advance. It gives the student a makeup credit valid for {academy.makeup_credit_validity_days} days.</p>
          {cancelled ? <Empty>This class was cancelled.</Empty> : !rows.length ? <Empty>No students enrolled in this batch.</Empty> : (
            <ActionForm action={saveAttendance.bind(null, session.id)}>
              <ul className="divide-y divide-zinc-100">
                {rows.map((st) => {
                  const current = markByStudent.get(st.id)?.status ?? "present";
                  return (
                    <li key={st.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                      <span className="text-sm font-medium">{st.name}{st.makeup && <span className="ml-2"><Badge tone="blue">makeup</Badge></span>}</span>
                      <span className="flex gap-1" role="radiogroup" aria-label={`Attendance for ${st.name}`}>
                        {OPTIONS.filter((o) => !(st.makeup && o.value === "excused")).map((o) => (
                          <label key={o.value} className="cursor-pointer">
                            <input type="radio" name={`status:${st.id}`} value={o.value} defaultChecked={current === o.value} disabled={!canMark} className="peer sr-only" />
                            <span className={`inline-block rounded-lg border border-zinc-300 px-3 py-2 text-xs font-medium peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-brand-100 ${o.on}`}>{o.label}</span>
                          </label>
                        ))}
                      </span>
                    </li>
                  );
                })}
              </ul>
              {canMark && (
                <div className="mt-4 space-y-3 border-t border-zinc-100 pt-4">
                  <input name="notes" className="input" placeholder="Class notes (what was covered, homework…)" defaultValue={session.notes ?? ""} />
                  <SubmitButton className="btn btn-primary w-full sm:w-auto">Save attendance</SubmitButton>
                </div>
              )}
            </ActionForm>
          )}
        </section>

        {canMark && (
          <aside className="space-y-6">
            {!cancelled && (
              <section className="card">
                <h2 className="mb-1 font-semibold">Add makeup student</h2>
                <p className="mb-3 text-xs text-zinc-500">Students holding an unused makeup credit.</p>
                {!creditOptions.length ? <p className="text-sm text-zinc-500">No open credits.</p> : (
                  <ActionForm action={addMakeupStudent.bind(null, session.id)} resetOnSuccess className="space-y-3">
                    <select name="credit_id" className="input" required defaultValue="">
                      <option value="" disabled>Student…</option>
                      {creditOptions.map((c) => <option key={c.id} value={c.id}>{c.student?.name} (expires {formatDate(c.expires_on)})</option>)}
                    </select>
                    <SubmitButton className="btn w-full">Add to this class</SubmitButton>
                  </ActionForm>
                )}
              </section>
            )}
            {session.status !== "completed" && (
              <section className="card">
                <h2 className="mb-3 font-semibold">{cancelled ? "Restore class" : "Cancel class"}</h2>
                <form action={setSessionStatus.bind(null, session.id, cancelled ? "scheduled" : "cancelled")}>
                  <button className="btn w-full">{cancelled ? "Restore this class" : "Cancel this class"}</button>
                </form>
              </section>
            )}
          </aside>
        )}
      </div>
    </>
  );
}
