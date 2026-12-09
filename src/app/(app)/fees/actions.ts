"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/dal";
import { dbError, fail, ok, str, type ActionState } from "@/lib/action";
import { formatINR, rupeesToPaise, todayISO, zonedMidnight } from "@/lib/format";
import { ensurePaymentLink, invalidatePaymentLink, sendFeeReminder } from "@/lib/reminders";

const METHODS = ["upi", "cash", "card", "bank_transfer", "other"] as const;

export async function createFeePlan(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, academy } = await requireStaff();
  const name = str(fd, "name");
  const amount = rupeesToPaise(fd.get("amount"));
  if (!name) return fail("Plan name is required");
  if (amount === null || amount <= 0) return fail("Enter a valid amount");
  const cycle = String(fd.get("billing_cycle"));
  if (!["monthly", "quarterly", "one_time"].includes(cycle)) return fail("Invalid billing cycle");
  const gst = Number(fd.get("gst_rate") || 0);
  if (!(gst >= 0 && gst <= 28)) return fail("GST must be between 0 and 28%");

  const { error } = await supabase.from("fee_plans").insert({
    academy_id: academy.id, name, amount_paise: amount, billing_cycle: cycle as "monthly" | "quarterly" | "one_time", gst_rate: gst,
  });
  if (error) return dbError(error);
  revalidatePath("/fees/plans");
  return ok(`Added ${name}`);
}

export async function toggleFeePlan(planId: string, active: boolean): Promise<void> {
  const { supabase, academy } = await requireStaff();
  await supabase.from("fee_plans").update({ active }).eq("id", planId).eq("academy_id", academy.id);
  revalidatePath("/fees/plans");
}

export async function generateInvoices(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, academy } = await requireStaff();
  const month = str(fd, "month"); // YYYY-MM
  if (!month || !/^\d{4}-\d{2}$/.test(month)) return fail("Pick a month");
  const { data, error } = await supabase.rpc("generate_invoices", { p_academy: academy.id, p_month: `${month}-01` });
  if (error) return dbError(error);
  revalidatePath("/fees");
  return ok(data ? `Created ${data} invoice${data === 1 ? "" : "s"}` : "No new invoices — everyone is already billed for that month");
}

export async function createOneOffInvoice(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, academy } = await requireStaff();
  const studentId = str(fd, "student_id");
  const description = str(fd, "description");
  const amount = rupeesToPaise(fd.get("amount"));
  const due = str(fd, "due_date");
  if (!studentId || !description) return fail("Pick a student and describe the charge");
  if (amount === null || amount <= 0) return fail("Enter a valid amount");
  if (!due || !/^\d{4}-\d{2}-\d{2}$/.test(due)) return fail("Pick a due date");
  const gst = Number(fd.get("gst_rate") || 0);
  if (!(gst >= 0 && gst <= 28)) return fail("GST must be between 0 and 28%");

  const { data: id, error } = await supabase.rpc("create_invoice", {
    p_academy: academy.id, p_student: studentId, p_description: description, p_amount_paise: amount, p_due_date: due, p_gst_rate: gst,
  });
  if (error) return dbError(error);
  revalidatePath("/fees");
  redirect(`/fees/${id}`);
}

export async function recordPayment(invoiceId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, academy, user } = await requireStaff();
  const amount = rupeesToPaise(fd.get("amount"));
  if (amount === null || amount <= 0) return fail("Enter a valid amount");
  const method = String(fd.get("method"));
  if (!(METHODS as readonly string[]).includes(method)) return fail("Pick a payment method");

  const { data: inv } = await supabase
    .from("invoices").select("total_paise, paid_paise, status, student_id").eq("id", invoiceId).eq("academy_id", academy.id).maybeSingle();
  if (!inv) return fail("Invoice not found");
  if (inv.status === "void") return fail("This invoice is void");
  const due = inv.total_paise - inv.paid_paise;
  if (amount > due) return fail(`Only ${formatINR(due)} is due on this invoice`);

  const paidOn = str(fd, "paid_on");
  const today = todayISO(academy.timezone);
  if (paidOn && (!/^\d{4}-\d{2}-\d{2}$/.test(paidOn) || paidOn > today)) return fail("Payment date can't be in the future");
  const backdated = paidOn !== null && paidOn !== today;
  const { error } = await supabase.from("payments").insert({
    academy_id: academy.id,
    invoice_id: invoiceId,
    amount_paise: amount,
    method: method as (typeof METHODS)[number],
    provider_ref: str(fd, "reference"),
    // A back-dated payment is stamped at noon local time on that day.
    paid_at: backdated ? new Date(zonedMidnight(paidOn, academy.timezone).getTime() + 12 * 3_600_000).toISOString() : new Date().toISOString(),
    recorded_by: user.id,
    notes: str(fd, "notes"),
  });
  if (error) return error.code === "23505" ? fail("A payment with that reference is already recorded") : dbError(error);
  // The online link was for the old amount due; retire it.
  await invalidatePaymentLink(supabase, invoiceId).catch((e) => console.error("cancel payment link failed", e));
  revalidatePath(`/fees/${invoiceId}`);
  revalidatePath("/fees");
  revalidatePath(`/students/${inv.student_id}`);
  return ok(`Recorded ${formatINR(amount)}`);
}

export async function createLink(invoiceId: string, _: ActionState, _fd: FormData): Promise<ActionState> {
  const { supabase, academy } = await requireStaff();
  const { data: inv } = await supabase.from("invoices").select("id").eq("id", invoiceId).eq("academy_id", academy.id).maybeSingle();
  if (!inv) return fail("Invoice not found");
  try {
    const url = await ensurePaymentLink(supabase, invoiceId);
    revalidatePath(`/fees/${invoiceId}`);
    return url ? ok("Payment link ready") : fail("Nothing is due on this invoice");
  } catch (e) {
    return fail((e as Error).message);
  }
}

export async function remind(invoiceId: string, _: ActionState, _fd: FormData): Promise<ActionState> {
  const { supabase, academy } = await requireStaff();
  const { data: inv } = await supabase.from("invoices").select("id").eq("id", invoiceId).eq("academy_id", academy.id).maybeSingle();
  if (!inv) return fail("Invoice not found");
  try {
    const r = await sendFeeReminder(supabase, invoiceId);
    revalidatePath(`/fees/${invoiceId}`);
    return r.status === "sent" ? ok(r.detail) : fail(`Not sent: ${r.detail}`);
  } catch (e) {
    return fail((e as Error).message);
  }
}

export async function voidInvoice(invoiceId: string, _: ActionState, _fd: FormData): Promise<ActionState> {
  const { supabase, academy } = await requireStaff();
  const { data: inv } = await supabase.from("invoices").select("paid_paise").eq("id", invoiceId).eq("academy_id", academy.id).maybeSingle();
  if (!inv) return fail("Invoice not found");
  if (inv.paid_paise > 0) return fail("This invoice has payments recorded, so it can't be voided");
  try {
    await invalidatePaymentLink(supabase, invoiceId);
  } catch (e) {
    return fail(`Couldn't cancel the online payment link, so the invoice was not voided: ${(e as Error).message}`);
  }
  const { error } = await supabase.from("invoices").update({ status: "void" }).eq("id", invoiceId);
  if (error) return dbError(error);
  revalidatePath(`/fees/${invoiceId}`);
  revalidatePath("/fees");
  return ok("Invoice voided");
}
