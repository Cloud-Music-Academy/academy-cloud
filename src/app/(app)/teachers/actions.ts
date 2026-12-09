"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireAcademy, requireStaff } from "@/lib/dal";
import { createAdminClient } from "@/lib/supabase/admin";
import { dbError, fail, ok, str, type ActionState } from "@/lib/action";
import { normalizePhone } from "@/lib/format";

export async function createTeacher(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, academy } = await requireStaff();
  const name = str(fd, "name");
  if (!name) return fail("Teacher name is required");
  const rawPhone = str(fd, "phone");
  const phone = normalizePhone(rawPhone);
  if (rawPhone && !phone) return fail("Phone number looks invalid");
  const instruments = (str(fd, "instruments") ?? "").split(",").map((s) => s.trim()).filter(Boolean);

  const { error } = await supabase.from("teachers").insert({
    academy_id: academy.id, name, phone, email: str(fd, "email")?.toLowerCase() ?? null, instruments,
  });
  if (error) return dbError(error);
  revalidatePath("/teachers");
  return ok(`Added ${name}`);
}

/**
 * Give a teacher a login: creates the auth user with a temporary password,
 * adds them to the academy as `teacher`, and links the teacher record.
 * Owner-only, because it uses the service-role client.
 */
export async function createTeacherLogin(teacherId: string, _: ActionState, _fd: FormData): Promise<ActionState> {
  const { supabase, academy, role } = await requireAcademy();
  if (role !== "owner") return fail("Only the academy owner can create logins");

  const { data: teacher } = await supabase
    .from("teachers").select("id, name, email, user_id").eq("id", teacherId).eq("academy_id", academy.id).maybeSingle();
  if (!teacher) return fail("Teacher not found");
  if (teacher.user_id) return fail("This teacher already has a login");
  if (!teacher.email) return fail("Add an email address for this teacher first");

  const admin = createAdminClient();
  const password = randomBytes(9).toString("base64url");
  const { data: created, error } = await admin.auth.admin.createUser({ email: teacher.email, password, email_confirm: true });
  if (error || !created.user) {
    return fail(
      /already/i.test(error?.message ?? "")
        ? "That email already has an account. Use a different email for this teacher."
        : error?.message ?? "Could not create the login",
    );
  }

  // RLS: owner may manage members and teachers of their own academy.
  const { error: memberErr } = await supabase
    .from("academy_members").insert({ academy_id: academy.id, user_id: created.user.id, role: "teacher" });
  const { error: linkErr } = memberErr
    ? { error: memberErr }
    : await supabase.from("teachers").update({ user_id: created.user.id }).eq("id", teacher.id);
  if (memberErr || linkErr) {
    await admin.auth.admin.deleteUser(created.user.id); // don't leave an orphaned account
    return dbError(memberErr ?? linkErr);
  }

  revalidatePath("/teachers");
  return ok(`Login created. Share with ${teacher.name}: ${teacher.email} / temporary password ${password} — shown only once.`);
}
