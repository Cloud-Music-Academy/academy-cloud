"use server";

import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getUser, ACADEMY_COOKIE } from "@/lib/dal";
import { dbError, fail, type ActionState } from "@/lib/action";
import { normalizePhone } from "@/lib/format";

const Schema = z.object({
  name: z.string().trim().min(2, "Academy name is required"),
  city: z.string().trim().optional(),
  phone: z.string().optional(),
});

export async function createAcademy(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await getUser();
  if (!user) redirect("/login");
  const parsed = Schema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return fail(parsed.error.issues[0].message);

  const supabase = await createClient();
  const { data: id, error } = await supabase.rpc("create_academy", {
    p_name: parsed.data.name,
    p_city: parsed.data.city ?? "",
    p_phone: normalizePhone(parsed.data.phone) ?? "",
  });
  if (error) return dbError(error);

  (await cookies()).set(ACADEMY_COOKIE, id, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
  redirect("/dashboard");
}
