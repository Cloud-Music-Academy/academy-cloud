import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/lib/dal";
import { WEEKDAYS } from "@/lib/format";
import { Badge, Empty, PageHeader } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/form";
import { SlotFields } from "@/components/slot-fields";
import { createBatch, createCourse } from "./actions";

export const metadata: Metadata = { title: "Batches" };

export default async function BatchesPage() {
  const { supabase, academy } = await requireStaff();
  const [{ data: batches, error }, { data: courses }, { data: teachers }] = await Promise.all([
    supabase.from("batches")
      .select("id, name, kind, capacity, room, active, course:courses(name, instrument), teacher:teachers(name), slots:batch_slots(weekday, start_time), enrollments(status)")
      .eq("academy_id", academy.id).order("name"),
    supabase.from("courses").select("id, name, instrument, duration_min").eq("academy_id", academy.id).order("name"),
    supabase.from("teachers").select("id, name").eq("academy_id", academy.id).eq("active", true).order("name"),
  ]);
  if (error) throw error;

  return (
    <>
      <PageHeader title="Batches" subtitle="Group classes and 1:1 slots, each with a weekly schedule." />
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <section className="card p-0">
          {!batches.length ? <Empty>No batches yet. Add a course, then create your first batch.</Empty> : (
            <div className="overflow-x-auto">
              <table className="table">
                <thead><tr><th>Batch</th><th>Teacher</th><th>Schedule</th><th>Students</th></tr></thead>
                <tbody>
                  {batches.map((b) => {
                    const active = b.enrollments.filter((e) => e.status === "active").length;
                    return (
                      <tr key={b.id}>
                        <td>
                          <Link href={`/batches/${b.id}`} className="link">{b.name}</Link>
                          <div className="text-xs text-zinc-500">{b.course?.name} {b.kind === "one_on_one" && <Badge>1:1</Badge>}</div>
                        </td>
                        <td className="text-zinc-600">{b.teacher?.name ?? "—"}</td>
                        <td className="text-zinc-600">
                          {b.slots.sort((x, y) => x.weekday - y.weekday).map((s) => `${WEEKDAYS[s.weekday]} ${s.start_time.slice(0, 5)}`).join(", ") || "—"}
                        </td>
                        <td className="tabular-nums">{active}{b.capacity ? ` / ${b.capacity}` : ""}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <aside className="space-y-6">
          <section className="card">
            <h2 className="mb-3 font-semibold">New batch</h2>
            {!courses?.length ? <p className="text-sm text-zinc-500">Add a course below first.</p> : (
              <ActionForm action={createBatch} resetOnSuccess className="space-y-3">
                <label className="block"><span className="label">Batch name *</span><input className="input" name="name" placeholder="Keyboard Beginners — Sat AM" required /></label>
                <label className="block"><span className="label">Course *</span>
                  <select className="input" name="course_id" required>{courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
                </label>
                <label className="block"><span className="label">Teacher</span>
                  <select className="input" name="teacher_id" defaultValue=""><option value="">Unassigned</option>{teachers?.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <label className="block"><span className="label">Type</span>
                    <select className="input" name="kind"><option value="group">Group</option><option value="one_on_one">1:1</option></select>
                  </label>
                  <label className="block"><span className="label">Capacity</span><input className="input" name="capacity" type="number" min={1} placeholder="8" /></label>
                  <label className="block"><span className="label">Room</span><input className="input" name="room" /></label>
                </div>
                <SlotFields />
                <SubmitButton className="btn btn-primary w-full">Create batch</SubmitButton>
              </ActionForm>
            )}
          </section>

          <section className="card">
            <h2 className="mb-3 font-semibold">Courses</h2>
            {!!courses?.length && (
              <ul className="mb-4 space-y-1 text-sm">
                {courses.map((c) => <li key={c.id} className="flex justify-between"><span>{c.name}</span><span className="text-zinc-500">{c.instrument} · {c.duration_min}m</span></li>)}
              </ul>
            )}
            <ActionForm action={createCourse} resetOnSuccess className="space-y-3">
              <label className="block"><span className="label">Course name *</span><input className="input" name="name" placeholder="Keyboard — Trinity Grade 2" required /></label>
              <div className="grid grid-cols-3 gap-2">
                <label className="block"><span className="label">Instrument *</span><input className="input" name="instrument" placeholder="Keyboard" required /></label>
                <label className="block"><span className="label">Level</span><input className="input" name="level" placeholder="Grade 2" /></label>
                <label className="block"><span className="label">Minutes</span><input className="input" name="duration_min" type="number" defaultValue={60} min={15} max={240} /></label>
              </div>
              <SubmitButton className="btn w-full">Add course</SubmitButton>
            </ActionForm>
          </section>
        </aside>
      </div>
    </>
  );
}
