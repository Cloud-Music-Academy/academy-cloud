"use client";

import { useActionState } from "react";
import { SubmitButton } from "@/components/form";
import { createTeacherLogin } from "./actions";

/**
 * "Create login" button for a teacher. Stays mounted after the login exists so
 * the one-time temporary password remains on screen until the owner leaves the page.
 */
export function TeacherLogin({ teacherId, hasLogin }: { teacherId: string; hasLogin: boolean }) {
  const [state, action] = useActionState(createTeacherLogin.bind(null, teacherId), null);

  if (state?.ok) {
    return (
      <p aria-live="polite" className="mt-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
        {state.message}
      </p>
    );
  }
  if (hasLogin) return null;
  return (
    <form action={action} className="mt-2">
      <SubmitButton className="btn btn-sm" pendingText="Creating…">Create login</SubmitButton>
      {state?.message && <p aria-live="polite" className="mt-2 text-sm text-red-600">{state.message}</p>}
    </form>
  );
}
