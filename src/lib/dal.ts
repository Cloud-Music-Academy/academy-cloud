import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/database.types";

export type Role = Database["public"]["Enums"]["member_role"];
export type Academy = Database["public"]["Tables"]["academies"]["Row"];

export const ACADEMY_COOKIE = "academy_id";

/** Verified user (JWT checked by getClaims) or null. Deduped per request. */
export const getUser = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;
  return { id: claims.sub as string, email: (claims.email as string | undefined) ?? null };
});

/**
 * Resolve the signed-in user and their current academy. Redirects to /login
 * or /onboarding when either is missing. Every server page/action that touches
 * academy data goes through here.
 */
export const requireAcademy = cache(async () => {
  const user = await getUser();
  if (!user) redirect("/login");

  const supabase = await createClient();
  const { data: memberships, error } = await supabase
    .from("academy_members")
    .select("role, academy:academies(*)")
    .eq("user_id", user.id)
    .order("created_at");
  if (error) throw error;
  if (!memberships?.length) redirect("/onboarding");

  const preferred = (await cookies()).get(ACADEMY_COOKIE)?.value;
  const current = memberships.find((m) => m.academy?.id === preferred) ?? memberships[0];

  return {
    supabase,
    user,
    academy: current.academy as Academy,
    role: current.role as Role,
    isStaff: current.role === "owner" || current.role === "admin",
    academies: memberships.map((m) => ({ id: m.academy!.id, name: m.academy!.name, role: m.role })),
  };
});

/** Owner/admin only. Teachers get bounced to the schedule. */
export async function requireStaff() {
  const ctx = await requireAcademy();
  if (!ctx.isStaff) redirect("/schedule");
  return ctx;
}
