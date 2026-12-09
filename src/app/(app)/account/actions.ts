"use server";

import { getUser } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { fail, ok, type ActionState } from "@/lib/action";

export async function changePassword(_: ActionState, fd: FormData): Promise<ActionState> {
  if (!(await getUser())) return fail("Please sign in again");
  const password = String(fd.get("password") ?? "");
  if (password.length < 8) return fail("Password must be at least 8 characters");
  if (password !== fd.get("confirm")) return fail("Passwords don't match");
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  return error ? fail(error.message) : ok("Password updated");
}
