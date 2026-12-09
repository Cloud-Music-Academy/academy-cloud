import type { Metadata } from "next";
import { ActionForm, SubmitButton } from "@/components/form";
import { createAcademy } from "./actions";

export const metadata: Metadata = { title: "Set up your academy" };

export default function OnboardingPage() {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-md">
        <h1 className="text-xl font-semibold">Set up your academy</h1>
        <p className="mt-1 mb-6 text-sm text-zinc-500">You can change these later in Settings.</p>
        <div className="card">
          <ActionForm action={createAcademy} className="space-y-4">
            <label className="block">
              <span className="label">Academy name</span>
              <input className="input" name="name" placeholder="Harmony School of Music" required />
            </label>
            <label className="block">
              <span className="label">City</span>
              <input className="input" name="city" placeholder="Bengaluru" />
            </label>
            <label className="block">
              <span className="label">Contact phone</span>
              <input className="input" name="phone" type="tel" placeholder="98765 43210" />
            </label>
            <SubmitButton className="btn btn-primary w-full">Create academy</SubmitButton>
          </ActionForm>
        </div>
      </div>
    </main>
  );
}
