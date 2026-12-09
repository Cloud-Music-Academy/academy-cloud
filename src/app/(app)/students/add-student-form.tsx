"use client";

import { ActionForm, SubmitButton } from "@/components/form";
import { createStudent } from "./actions";

export function AddStudentForm() {
  return (
    <ActionForm action={createStudent} resetOnSuccess className="space-y-3">
      <label className="block"><span className="label">Student name *</span><input className="input" name="name" required /></label>
      <div className="grid grid-cols-2 gap-2">
        <label className="block"><span className="label">Phone</span><input className="input" name="phone" type="tel" /></label>
        <label className="block"><span className="label">Date of birth</span><input className="input" name="dob" type="date" /></label>
      </div>
      <label className="block"><span className="label">Email</span><input className="input" name="email" type="email" /></label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="whatsapp" /> Student opted in to WhatsApp (adults)</label>

      <fieldset className="space-y-3 rounded-lg border border-zinc-200 p-3">
        <legend className="px-1 text-xs font-medium text-zinc-600">Parent / guardian</legend>
        <label className="block"><span className="label">Name</span><input className="input" name="guardian_name" /></label>
        <div className="grid grid-cols-2 gap-2">
          <label className="block"><span className="label">Phone</span><input className="input" name="guardian_phone" type="tel" /></label>
          <label className="block"><span className="label">Relation</span><input className="input" name="guardian_relation" placeholder="Mother" /></label>
        </div>
        <label className="block"><span className="label">Email</span><input className="input" name="guardian_email" type="email" /></label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="guardian_whatsapp" /> Agreed to WhatsApp updates</label>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="guardian_consent" className="mt-1" /> Gave consent to store the child&apos;s data (DPDP Act)</label>
      </fieldset>

      <label className="block"><span className="label">Notes</span><textarea className="input" name="notes" rows={2} /></label>
      <SubmitButton className="btn btn-primary w-full">Add student</SubmitButton>
    </ActionForm>
  );
}
