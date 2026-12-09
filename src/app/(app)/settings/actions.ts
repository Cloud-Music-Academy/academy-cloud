"use server";

import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/dal";
import { dbError, fail, ok, str, type ActionState } from "@/lib/action";
import { normalizePhone } from "@/lib/format";

export async function updateAcademy(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, academy } = await requireStaff();
  const name = str(fd, "name");
  if (!name) return fail("Academy name is required");
  const rawPhone = str(fd, "phone");
  const phone = normalizePhone(rawPhone);
  if (rawPhone && !phone) return fail("Phone number looks invalid");
  const gstin = str(fd, "gstin")?.toUpperCase() ?? null;
  if (gstin && !/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/.test(gstin)) return fail("GSTIN format looks wrong (15 characters, e.g. 29ABCDE1234F1Z5)");
  const dueDay = Number(fd.get("invoice_due_day"));
  if (!Number.isInteger(dueDay) || dueDay < 1 || dueDay > 28) return fail("Due day must be between 1 and 28");
  const validity = Number(fd.get("makeup_credit_validity_days"));
  if (!Number.isInteger(validity) || validity < 1 || validity > 365) return fail("Makeup validity must be 1–365 days");
  const prefix = (str(fd, "invoice_prefix") ?? "INV").toUpperCase();
  if (!/^[A-Z0-9]{1,8}$/.test(prefix)) return fail("Invoice prefix: 1–8 letters or digits");

  const { error } = await supabase
    .from("academies")
    .update({
      name, city: str(fd, "city"), phone, email: str(fd, "email"), address: str(fd, "address"), gstin,
      invoice_due_day: dueDay, makeup_credit_validity_days: validity, invoice_prefix: prefix,
    })
    .eq("id", academy.id);
  if (error) return dbError(error);
  revalidatePath("/", "layout");
  return ok("Settings saved");
}
