import type { Metadata } from "next";
import { requireAcademy } from "@/lib/dal";
import { PageHeader } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/form";
import { changePassword } from "./actions";

export const metadata: Metadata = { title: "My account" };

export default async function AccountPage() {
  const { user, role } = await requireAcademy();
  return (
    <>
      <PageHeader title="My account" subtitle={`${user.email} · ${role}`} />
      <div className="max-w-sm space-y-6">
        <section className="card">
          <h2 className="mb-3 font-semibold">Change password</h2>
          <ActionForm action={changePassword} resetOnSuccess className="space-y-3">
            <label className="block"><span className="label">New password</span><input className="input" type="password" name="password" minLength={8} autoComplete="new-password" required /></label>
            <label className="block"><span className="label">Confirm</span><input className="input" type="password" name="confirm" minLength={8} autoComplete="new-password" required /></label>
            <SubmitButton>Update password</SubmitButton>
          </ActionForm>
        </section>
        <form action="/auth/signout" method="post"><button className="btn">Sign out</button></form>
      </div>
    </>
  );
}
