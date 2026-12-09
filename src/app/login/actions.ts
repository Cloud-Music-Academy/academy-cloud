"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { fail, ok, type ActionState } from "@/lib/action";

const Creds = z.object({
  email: z.email("Enter a valid email"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export async function signIn(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = Creds.safeParse({ email: fd.get("email"), password: fd.get("password") });
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return fail(error.message);
  redirect("/dashboard");
}

export async function signUp(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = Creds.safeParse({ email: fd.get("email"), password: fd.get("password") });
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const supabase = await createClient();
  const origin = (await headers()).get("origin") ?? process.env.NEXT_PUBLIC_SITE_URL ?? "";
  const { data, error } = await supabase.auth.signUp({
    ...parsed.data,
    options: { emailRedirectTo: `${origin}/auth/confirm?next=/onboarding` },
  });
  if (error) return fail(error.message);
  if (!data.session) return ok("Check your email to confirm your account, then sign in.");
  redirect("/onboarding");
}
