"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaff } from "@/lib/dal";
import { dbError, fail, ok, str, type ActionState } from "@/lib/action";
import { normalizePhone } from "@/lib/format";

type Ctx = Awaited<ReturnType<typeof requireStaff>>;

/** Find a guardian by phone within the academy, or create one. */
async function upsertGuardian(
  { supabase, academy }: Ctx,
  g: { name: string; phone: string | null; email: string | null; relation: string | null; optIn: boolean; consent: boolean },
) {
  if (g.phone) {
    const { data: existing } = await supabase
      .from("guardians").select("id").eq("academy_id", academy.id).eq("phone", g.phone).maybeSingle();
    if (existing) {
      const patch: { whatsapp_opt_in?: boolean; consent_at?: string } = {};
      if (g.optIn) patch.whatsapp_opt_in = true;
      if (g.consent) patch.consent_at = new Date().toISOString();
      if (Object.keys(patch).length) await supabase.from("guardians").update(patch).eq("id", existing.id);
      return existing.id;
    }
  }
  const { data, error } = await supabase
    .from("guardians")
    .insert({
      academy_id: academy.id,
      name: g.name,
      phone: g.phone,
      email: g.email,
      relation: g.relation,
      whatsapp_opt_in: g.optIn,
      consent_at: g.consent ? new Date().toISOString() : null,
    })
    .select("id")
    .single();
  if (error) throw error;
  return data.id;
}

export async function createStudent(_: ActionState, fd: FormData): Promise<ActionState> {
  const ctx = await requireStaff();
  const name = str(fd, "name");
  if (!name) return fail("Student name is required");

  const rawPhone = str(fd, "phone");
  const phone = normalizePhone(rawPhone);
  if (rawPhone && !phone) return fail("Student phone number looks invalid");

  let guardianId: string | null = null;
  const guardianName = str(fd, "guardian_name");
  if (guardianName) {
    const rawGPhone = str(fd, "guardian_phone");
    const gPhone = normalizePhone(rawGPhone);
    if (rawGPhone && !gPhone) return fail("Guardian phone number looks invalid");
    try {
      guardianId = await upsertGuardian(ctx, {
        name: guardianName,
        phone: gPhone,
        email: str(fd, "guardian_email"),
        relation: str(fd, "guardian_relation"),
        optIn: fd.get("guardian_whatsapp") === "on",
        consent: fd.get("guardian_consent") === "on",
      });
    } catch (e) {
      return dbError(e as { message: string });
    }
  }

  const { error } = await ctx.supabase.from("students").insert({
    academy_id: ctx.academy.id,
    guardian_id: guardianId,
    name,
    phone,
    email: str(fd, "email"),
    dob: str(fd, "dob"),
    whatsapp_opt_in: fd.get("whatsapp") === "on",
    notes: str(fd, "notes"),
  });
  if (error) return dbError(error);
  revalidatePath("/students");
  return ok(`Added ${name}`);
}

export async function updateStudent(id: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, academy } = await requireStaff();
  const name = str(fd, "name");
  if (!name) return fail("Name is required");
  const rawPhone = str(fd, "phone");
  const phone = normalizePhone(rawPhone);
  if (rawPhone && !phone) return fail("Phone number looks invalid");
  const status = String(fd.get("status")) as "active" | "paused" | "left";
  if (!["active", "paused", "left"].includes(status)) return fail("Invalid status");

  const { error } = await supabase
    .from("students")
    .update({
      name,
      phone,
      email: str(fd, "email"),
      dob: str(fd, "dob"),
      status,
      whatsapp_opt_in: fd.get("whatsapp") === "on",
      notes: str(fd, "notes"),
    })
    .eq("id", id)
    .eq("academy_id", academy.id);
  if (error) return dbError(error);

  // Leaving the academy ends active enrollments so they stop generating invoices.
  if (status === "left") {
    await supabase
      .from("enrollments")
      .update({ status: "ended", end_date: new Date().toISOString().slice(0, 10) })
      .eq("student_id", id)
      .eq("status", "active");
  }
  revalidatePath(`/students/${id}`);
  return ok("Saved");
}

const ImportRow = z.object({
  name: z.string().trim().min(1),
  phone: z.string().optional(),
  email: z.string().optional(),
  dob: z.string().optional(),
  guardian_name: z.string().optional(),
  guardian_phone: z.string().optional(),
  guardian_relation: z.string().optional(),
  notes: z.string().optional(),
});
export type ImportRowInput = z.input<typeof ImportRow>;

export async function importStudents(rows: ImportRowInput[]): Promise<{ imported: number; errors: string[] }> {
  const ctx = await requireStaff();
  if (!Array.isArray(rows) || rows.length > 1000) return { imported: 0, errors: ["Upload between 1 and 1000 rows"] };

  const errors: string[] = [];
  let imported = 0;
  for (const [i, raw] of rows.entries()) {
    const line = i + 2; // header is line 1
    const parsed = ImportRow.safeParse(raw);
    if (!parsed.success) {
      errors.push(`Row ${line}: name is required`);
      continue;
    }
    const r = parsed.data;
    const phone = normalizePhone(r.phone);
    const gPhone = normalizePhone(r.guardian_phone);
    const dob = r.dob && /^\d{4}-\d{2}-\d{2}$/.test(r.dob.trim()) ? r.dob.trim() : null;
    try {
      const guardianId = r.guardian_name?.trim()
        ? await upsertGuardian(ctx, {
            name: r.guardian_name.trim(),
            phone: gPhone,
            email: null,
            relation: r.guardian_relation?.trim() || null,
            optIn: false, // opt-in must be collected explicitly, never assumed from a spreadsheet
            consent: false,
          })
        : null;
      const { error } = await ctx.supabase.from("students").insert({
        academy_id: ctx.academy.id,
        guardian_id: guardianId,
        name: r.name,
        phone,
        email: r.email?.trim() || null,
        dob,
        notes: r.notes?.trim() || null,
      });
      if (error) throw error;
      imported++;
    } catch (e) {
      errors.push(`Row ${line} (${r.name}): ${(e as Error).message}`);
    }
  }
  revalidatePath("/students");
  return { imported, errors };
}
