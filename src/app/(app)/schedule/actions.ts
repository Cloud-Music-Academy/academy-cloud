"use server";

import { revalidatePath } from "next/cache";
import { requireAcademy, requireStaff } from "@/lib/dal";
import { dbError, fail, ok, str, type ActionState } from "@/lib/action";
import { addDays, todayISO, zonedMidnight } from "@/lib/format";

const ATTENDANCE = ["present", "late", "absent", "excused"] as const;
type AttendanceStatus = (typeof ATTENDANCE)[number];

export async function generateSessions(_: ActionState, _fd: FormData): Promise<ActionState> {
  const { supabase, academy } = await requireStaff();
  const today = todayISO(academy.timezone);
  const { data, error } = await supabase.rpc("generate_sessions", { p_academy: academy.id, p_from: today, p_to: addDays(today, 28) });
  if (error) return dbError(error);
  revalidatePath("/schedule");
  return ok(data ? `Added ${data} classes for the next 4 weeks` : "Schedule is already up to date");
}

/** One-off class (extra or makeup session) outside the weekly slots. */
export async function createSession(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, academy } = await requireStaff();
  const batchId = str(fd, "batch_id");
  const date = str(fd, "date");
  const time = str(fd, "time");
  const duration = Number(fd.get("duration") || 60);
  if (!batchId || !date || !time || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return fail("Pick a batch, date and time");
  if (!Number.isInteger(duration) || duration < 15 || duration > 240) return fail("Duration must be 15–240 minutes");

  const { data: batch } = await supabase.from("batches").select("teacher_id").eq("id", batchId).eq("academy_id", academy.id).maybeSingle();
  if (!batch) return fail("Batch not found");

  const [h, m] = time.split(":").map(Number);
  const start = new Date(zonedMidnight(date, academy.timezone).getTime() + (h * 60 + m) * 60_000);
  const { error } = await supabase.from("class_sessions").insert({
    academy_id: academy.id,
    batch_id: batchId,
    teacher_id: batch.teacher_id,
    starts_at: start.toISOString(),
    ends_at: new Date(start.getTime() + duration * 60_000).toISOString(),
    notes: str(fd, "notes"),
  });
  if (error) return error.code === "23505" ? fail("That batch already has a class at that time") : dbError(error);
  revalidatePath("/schedule");
  return ok("Class added");
}

/**
 * Save the register for a session. Form fields are `status:<studentId>`.
 * Allowed for owner/admin and for the session's own teacher (enforced by RLS).
 * "excused" earns a makeup credit via a database trigger.
 */
export async function saveAttendance(sessionId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, academy, user } = await requireAcademy();
  const rows: { academy_id: string; session_id: string; student_id: string; status: AttendanceStatus; marked_by: string; marked_at: string }[] = [];
  const now = new Date().toISOString();
  for (const [key, value] of fd.entries()) {
    if (!key.startsWith("status:")) continue;
    if (!(ATTENDANCE as readonly string[]).includes(String(value))) return fail("Invalid attendance value");
    rows.push({ academy_id: academy.id, session_id: sessionId, student_id: key.slice(7), status: value as AttendanceStatus, marked_by: user.id, marked_at: now });
  }
  if (!rows.length) return fail("Mark at least one student");

  const { error } = await supabase.from("attendance").upsert(rows, { onConflict: "session_id,student_id" });
  if (error) return dbError(error);

  const { error: sErr } = await supabase
    .from("class_sessions").update({ status: "completed", notes: str(fd, "notes") }).eq("id", sessionId).eq("academy_id", academy.id);
  if (sErr) return dbError(sErr);

  revalidatePath(`/sessions/${sessionId}`);
  revalidatePath("/schedule");
  const excused = rows.filter((r) => r.status === "excused").length;
  return ok(`Attendance saved for ${rows.length} students${excused ? ` · ${excused} makeup credit${excused > 1 ? "s" : ""} issued` : ""}`);
}

export async function setSessionStatus(sessionId: string, status: "scheduled" | "cancelled"): Promise<void> {
  const { supabase, academy } = await requireAcademy();
  await supabase.from("class_sessions").update({ status }).eq("id", sessionId).eq("academy_id", academy.id);
  revalidatePath(`/sessions/${sessionId}`);
  revalidatePath("/schedule");
}

/** Seat a student in this session using one of their makeup credits. */
export async function addMakeupStudent(sessionId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, academy, user } = await requireAcademy();
  const creditId = str(fd, "credit_id");
  if (!creditId) return fail("Pick a student with a makeup credit");

  const { data: credit } = await supabase
    .from("makeup_credits").select("id, student_id, status, expires_on").eq("id", creditId).eq("academy_id", academy.id).maybeSingle();
  if (!credit || credit.status !== "available") return fail("That credit is no longer available");
  if (credit.expires_on < todayISO(academy.timezone)) return fail("That credit has expired");

  const { error } = await supabase.from("attendance").insert({
    academy_id: academy.id, session_id: sessionId, student_id: credit.student_id,
    status: "present", makeup_credit_id: credit.id, marked_by: user.id,
  });
  if (error) return error.code === "23505" ? fail("That student is already on this register") : dbError(error);
  revalidatePath(`/sessions/${sessionId}`);
  return ok("Makeup student added and credit used");
}
