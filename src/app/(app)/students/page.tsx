import type { Metadata } from "next";
import Link from "next/link";
import { requireAcademy } from "@/lib/dal";
import { Badge, Empty, PageHeader } from "@/components/ui";
import { AddStudentForm } from "./add-student-form";

export const metadata: Metadata = { title: "Students" };

const STATUSES = ["active", "paused", "left", "all"] as const;

export default async function StudentsPage({ searchParams }: PageProps<"/students">) {
  const { supabase, academy, isStaff } = await requireAcademy();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const status = (STATUSES as readonly string[]).includes(String(sp.status)) ? String(sp.status) : "active";

  let query = supabase
    .from("students")
    .select("id, name, phone, status, joined_on, guardian:guardians(name, phone), enrollments(status, batch:batches(name))")
    .eq("academy_id", academy.id)
    .order("name")
    .limit(500);
  if (status !== "all") query = query.eq("status", status as "active" | "paused" | "left");
  if (q) query = query.or(`name.ilike.%${q.replace(/[%,()]/g, "")}%,phone.ilike.%${q.replace(/\D/g, "") || "~"}%`);
  const { data: students, error } = await query;
  if (error) throw error;

  return (
    <>
      <PageHeader
        title="Students"
        subtitle={`${students.length} shown`}
        actions={isStaff && <Link href="/students/import" className="btn">Import CSV</Link>}
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <section className="card p-0">
          <form className="flex flex-wrap gap-2 border-b border-zinc-100 p-3">
            <input name="q" defaultValue={q} placeholder="Search name or phone" className="input max-w-xs" />
            <select name="status" defaultValue={status} className="input w-auto">
              {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <button className="btn">Filter</button>
          </form>
          {!students.length ? (
            <Empty>No students yet. Add one, or import from a spreadsheet.</Empty>
          ) : (
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr><th>Name</th><th>Guardian</th><th>Batches</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {students.map((s) => (
                    <tr key={s.id}>
                      <td>
                        <Link href={`/students/${s.id}`} className="link">{s.name}</Link>
                        <div className="text-xs text-zinc-500">{s.phone ?? ""}</div>
                      </td>
                      <td className="text-zinc-600">
                        {s.guardian?.name ?? "—"}
                        <div className="text-xs text-zinc-500">{s.guardian?.phone ?? ""}</div>
                      </td>
                      <td className="text-zinc-600">
                        {s.enrollments.filter((e) => e.status === "active").map((e) => e.batch?.name).join(", ") || "—"}
                      </td>
                      <td>
                        <Badge tone={s.status === "active" ? "green" : s.status === "paused" ? "amber" : "gray"}>{s.status}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {isStaff && (
          <aside className="card h-fit">
            <h2 className="mb-3 font-semibold">Add student</h2>
            <AddStudentForm />
          </aside>
        )}
      </div>
    </>
  );
}
