export type ActionState = { ok: boolean; message: string } | null;

export const ok = (message: string): ActionState => ({ ok: true, message });
export const fail = (message: string): ActionState => ({ ok: false, message });

/** Turn a Postgres/PostgREST error into something a user can act on. */
export function dbError(e: { code?: string; message: string } | null | undefined): ActionState {
  if (!e) return fail("Something went wrong");
  if (e.code === "23505") return fail("That already exists.");
  if (e.code === "42501") return fail("You don't have permission to do that.");
  if (e.code === "23503") return fail("It's linked to other records and can't be changed that way.");
  return fail(e.message);
}

/** FormData helpers: trimmed string or null. */
export function str(fd: FormData, key: string): string | null {
  const v = fd.get(key);
  const s = typeof v === "string" ? v.trim() : "";
  return s ? s : null;
}
