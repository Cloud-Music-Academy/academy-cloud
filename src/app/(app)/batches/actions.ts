"use server";

import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/dal";
import { dbError, fail, ok, str, type ActionState } from "@/lib/action";
import { todayISO } from "@/lib/format";

export async function createCourse(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, academy } = await requireStaff();
  const name = str(fd, "name");
  const instrument = str(fd, "instrument");
  if (!name || !instrument) return fail("Course name and instrument are required");
  const duration = Number(fd.get("duration_min") || 60);
  if (!Number.isInteger(duration) || duration < 15 || duration > 240) return fail("Duration must be 15–240 minutes");

  const { error } = await supabase.from("courses").insert({
    academy_id: academy.id, name, instrument, level: str(fd, "level"), duration_min: duration,
  });
  if (error) return dbError(error);
  revalidatePath("/batches");
  return ok(`Added course ${name}`);
}

function parseSlots(fd: FormData, defaultDuration: number) {
  const days = fd.getAll("weekday").map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6);
  const start = str(fd, "start_time");
  const duration = Number(fd.get("slot_duration") || defaultDuration);
  if (!days.length || !start || !/^\d{2}:\d{2}/.test(start)) return null;
  if (!Number.isInteger(duration) || duration < 15 || duration > 240) return null;
  return days.map((weekday) => ({ weekday, start_time: start, duration_min: duration }));
}

export async function createBatch(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, academy } = await requireStaff();
  const name = str(fd, "name");
  const courseId = str(fd, "course_id");
  if (!name || !courseId) return fail("Batch name and course are required");
  const kind = fd.get("kind") === "one_on_one" ? "one_on_one" : "group";
  const capRaw = str(fd, "capacity");
  const capacity = kind === "one_on_one" ? 1 : capRaw ? Number(capRaw) : null;
  if (capacity !== null && (!Number.isInteger(capacity) || capacity < 1)) return fail("Capacity must be a positive number");

  const slots = parseSlots(fd, 60);
  if (!slots) return fail("Pick at least one weekday, a start time and a duration of 15–240 minutes");

  const { data: batch, error } = await supabase
    .from("batches")
    .insert({ academy_id: academy.id, name, course_id: courseId, teacher_id: str(fd, "teacher_id"), kind, capacity, room: str(fd, "room") })
    .select("id")
    .single();
  if (error) return dbError(error);

  const { error: slotErr } = await supabase
    .from("batch_slots")
    .insert(slots.map((s) => ({ ...s, academy_id: academy.id, batch_id: batch.id })));
  if (slotErr) return dbError(slotErr);

  // Put the next four weeks on the calendar straight away.
  const today = todayISO(academy.timezone);
  await supabase.rpc("generate_sessions", { p_academy: academy.id, p_from: today, p_to: todayISO(academy.timezone, 28) });

  revalidatePath("/batches");
  revalidatePath("/schedule");
  return ok(`Created ${name} and scheduled the next 4 weeks`);
}

export async function addSlot(batchId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, academy } = await requireStaff();
  const slots = parseSlots(fd, 60);
  if (!slots) return fail("Pick a weekday, a start time and a duration of 15–240 minutes");
  const { error } = await supabase.from("batch_slots").insert(slots.map((s) => ({ ...s, academy_id: academy.id, batch_id: batchId })));
  if (error) return dbError(error);
  await supabase.rpc("generate_sessions", { p_academy: academy.id, p_from: todayISO(academy.timezone), p_to: todayISO(academy.timezone, 28) });
  revalidatePath(`/batches/${batchId}`);
  return ok("Slot added");
}

/** Removes the weekly slot and its future, still-scheduled sessions. Past sessions are kept. */
export async function removeSlot(slotId: string, batchId: string): Promise<void> {
  const { supabase, academy } = await requireStaff();
  await supabase.from("class_sessions").delete()
    .eq("academy_id", academy.id).eq("slot_id", slotId).eq("status", "scheduled").gt("starts_at", new Date().toISOString());
  await supabase.from("batch_slots").delete().eq("id", slotId).eq("academy_id", academy.id);
  revalidatePath(`/batches/${batchId}`);
  revalidatePath("/schedule");
}

export async function enrollStudent(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, academy } = await requireStaff();
  const studentId = str(fd, "student_id");
  const batchId = str(fd, "batch_id");
  if (!studentId || !batchId) return fail("Pick a student and a batch");

  const [{ data: batch }, { count }] = await Promise.all([
    supabase.from("batches").select("name, capacity").eq("id", batchId).eq("academy_id", academy.id).maybeSingle(),
    supabase.from("enrollments").select("id", { count: "exact", head: true }).eq("batch_id", batchId).eq("status", "active"),
  ]);
  if (!batch) return fail("Batch not found");
  if (batch.capacity !== null && (count ?? 0) >= batch.capacity) return fail(`${batch.name} is full (${batch.capacity} seats)`);

  const { error } = await supabase.from("enrollments").insert({
    academy_id: academy.id,
    student_id: studentId,
    batch_id: batchId,
    fee_plan_id: str(fd, "fee_plan_id"),
    start_date: str(fd, "start_date") ?? todayISO(academy.timezone),
  });
  if (error) return error.code === "23505" ? fail("Already enrolled in this batch") : dbError(error);
  revalidatePath(`/students/${studentId}`);
  revalidatePath(`/batches/${batchId}`);
  return ok("Enrolled");
}

export async function endEnrollment(enrollmentId: string): Promise<void> {
  const { supabase, academy } = await requireStaff();
  const { data } = await supabase
    .from("enrollments")
    .update({ status: "ended", end_date: todayISO(academy.timezone) })
    .eq("id", enrollmentId)
    .eq("academy_id", academy.id)
    .select("student_id, batch_id")
    .maybeSingle();
  if (data) {
    revalidatePath(`/students/${data.student_id}`);
    revalidatePath(`/batches/${data.batch_id}`);
  }
}
