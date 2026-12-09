import type { Metadata } from "next";
import { requireStaff } from "@/lib/dal";
import { Badge, Empty, PageHeader } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/form";
import { createTeacher } from "./actions";
import { TeacherLogin } from "./teacher-login";

export const metadata: Metadata = { title: "Teachers" };

export default async function TeachersPage() {
  const { supabase, academy, role } = await requireStaff();
  const { data: teachers, error } = await supabase
    .from("teachers").select("id, name, phone, email, instruments, user_id, active, batches(id)")
    .eq("academy_id", academy.id).order("name");
  if (error) throw error;

  return (
    <>
      <PageHeader title="Teachers" subtitle="Teachers with a login can see their schedule and mark attendance from their phone." />
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <section className="card">
          {!teachers.length ? <Empty>No teachers yet.</Empty> : (
            <ul className="divide-y divide-zinc-100">
              {teachers.map((t) => (
                <li key={t.id} className="py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-medium">{t.name}</div>
                      <div className="text-xs text-zinc-500">
                        {[t.instruments.join(", "), t.phone, t.email].filter(Boolean).join(" · ") || "No contact details"} · {t.batches.length} batches
                      </div>
                    </div>
                    {t.user_id ? <Badge tone="green">has login</Badge> : role !== "owner" ? <Badge>no login</Badge> : null}
                  </div>
                  {role === "owner" && <TeacherLogin teacherId={t.id} hasLogin={Boolean(t.user_id)} />}
                </li>
              ))}
            </ul>
          )}
        </section>
        <aside className="card h-fit">
          <h2 className="mb-3 font-semibold">Add teacher</h2>
          <ActionForm action={createTeacher} resetOnSuccess className="space-y-3">
            <label className="block"><span className="label">Name *</span><input className="input" name="name" required /></label>
            <label className="block"><span className="label">Phone</span><input className="input" name="phone" type="tel" /></label>
            <label className="block"><span className="label">Email (needed for a login)</span><input className="input" name="email" type="email" /></label>
            <label className="block"><span className="label">Instruments (comma-separated)</span><input className="input" name="instruments" placeholder="Keyboard, Piano" /></label>
            <SubmitButton className="btn btn-primary w-full">Add teacher</SubmitButton>
          </ActionForm>
        </aside>
      </div>
    </>
  );
}
