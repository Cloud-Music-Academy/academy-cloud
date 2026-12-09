import type { Metadata } from "next";
import Link from "next/link";
import { requireAcademy } from "@/lib/dal";
import { addDays, dateKey, formatDayHeading, formatTime, isPast, todayISO, zonedMidnight } from "@/lib/format";
import { Badge, Empty, PageHeader } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/form";
import { createSession, generateSessions } from "./actions";

export const metadata: Metadata = { title: "Schedule" };

export default async function SchedulePage({ searchParams }: PageProps<"/schedule">) {
  const { supabase, academy, isStaff, user } = await requireAcademy();
  const tz = academy.timezone;
  const sp = await searchParams;
  const today = todayISO(tz);
  const from = typeof sp.from === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.from) ? sp.from : today;
  const to = addDays(from, 7);

  let query = supabase
    .from("class_sessions")
    .select("id, starts_at, ends_at, status, batch:batches(name, room), teacher:teachers(name, user_id), attendance(id)")
    .eq("academy_id", academy.id)
    .gte("starts_at", zonedMidnight(from, tz).toISOString())
    .lt("starts_at", zonedMidnight(to, tz).toISOString())
    .order("starts_at");

  // Teachers see their own classes.
  let myTeacherId: string | null = null;
  if (!isStaff) {
    const { data: me } = await supabase.from("teachers").select("id").eq("academy_id", academy.id).eq("user_id", user.id).maybeSingle();
    myTeacherId = me?.id ?? null;
    query = query.eq("teacher_id", myTeacherId ?? "00000000-0000-0000-0000-000000000000");
  }
  const [{ data: sessions, error }, { data: batches }] = await Promise.all([
    query,
    isStaff ? supabase.from("batches").select("id, name").eq("academy_id", academy.id).eq("active", true).order("name") : Promise.resolve({ data: [] as { id: string; name: string }[] }),
  ]);
  if (error) throw error;

  const days = new Map<string, typeof sessions>();
  for (let i = 0; i < 7; i++) days.set(addDays(from, i), []);
  for (const s of sessions) days.get(dateKey(s.starts_at, tz))?.push(s);

  return (
    <>
      <PageHeader
        title="Schedule"
        subtitle={isStaff ? "Tap a class to take attendance." : "Your classes this week. Tap one to take attendance."}
        actions={
          <>
            <Link href={`/schedule?from=${addDays(from, -7)}`} className="btn">← Prev</Link>
            <Link href="/schedule" className="btn">Today</Link>
            <Link href={`/schedule?from=${to}`} className="btn">Next →</Link>
          </>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="space-y-4">
          {[...days.entries()].map(([day, list]) => (
            <section key={day} className="card">
              <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold">
                {formatDayHeading(zonedMidnight(day, tz), tz)} {day === today && <Badge tone="blue">today</Badge>}
              </h2>
              {!list.length ? <p className="text-sm text-zinc-400">No classes</p> : (
                <ul className="divide-y divide-zinc-100">
                  {list.map((s) => {
                    const needsMarking = s.status === "scheduled" && isPast(s.ends_at);
                    return (
                      <li key={s.id}>
                        <Link href={`/sessions/${s.id}`} className="flex items-center justify-between gap-3 py-2.5 hover:bg-zinc-50">
                          <div className="flex items-center gap-3">
                            <div className="w-20 text-sm font-medium tabular-nums">{formatTime(s.starts_at, tz)}</div>
                            <div>
                              <div className="text-sm font-medium">{s.batch?.name}</div>
                              <div className="text-xs text-zinc-500">{s.teacher?.name ?? "No teacher"}{s.batch?.room ? ` · ${s.batch.room}` : ""}</div>
                            </div>
                          </div>
                          {s.status === "cancelled" ? <Badge>cancelled</Badge>
                            : s.status === "completed" ? <Badge tone="green">marked · {s.attendance.length}</Badge>
                            : needsMarking ? <Badge tone="amber">needs attendance</Badge>
                            : <Badge tone="blue">scheduled</Badge>}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          ))}
          {!sessions.length && isStaff && <Empty>No classes this week. Create batches, then generate the schedule.</Empty>}
        </div>

        {isStaff && (
          <aside className="space-y-6">
            <section className="card">
              <h2 className="mb-1 font-semibold">Weekly classes</h2>
              <p className="mb-3 text-xs text-zinc-500">Creates classes from every batch&apos;s weekly slots for the next 4 weeks. Safe to run again.</p>
              <ActionForm action={generateSessions}><SubmitButton className="btn w-full" pendingText="Generating…">Generate next 4 weeks</SubmitButton></ActionForm>
            </section>
            <section className="card">
              <h2 className="mb-3 font-semibold">Add a one-off class</h2>
              <ActionForm action={createSession} resetOnSuccess className="space-y-3">
                <select name="batch_id" className="input" required defaultValue="">
                  <option value="" disabled>Batch…</option>
                  {batches?.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <input type="date" name="date" className="input" defaultValue={today} required />
                  <input type="time" name="time" className="input" required />
                </div>
                <input type="number" name="duration" className="input" defaultValue={60} min={15} max={240} step={5} aria-label="Duration in minutes" />
                <input name="notes" className="input" placeholder="Note (e.g. makeup class)" />
                <SubmitButton className="btn w-full">Add class</SubmitButton>
              </ActionForm>
            </section>
          </aside>
        )}
      </div>
    </>
  );
}
