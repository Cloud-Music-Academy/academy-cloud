import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/lib/dal";
import { addDays, formatDate, formatINR, formatTime, todayISO, zonedMidnight } from "@/lib/format";
import { Badge, Empty, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Dashboard" };

type Stats = {
  active_students: number;
  sessions_today: number;
  attendance_rate_30d: number | null;
  makeup_credits_available: number;
  outstanding_paise: number;
  overdue_paise: number;
  overdue_count: number;
  collected_this_month_paise: number;
};

export default async function DashboardPage() {
  const { supabase, academy } = await requireStaff();
  const tz = academy.timezone;
  const today = todayISO(tz);
  const dayStart = zonedMidnight(today, tz).toISOString();
  const dayEnd = zonedMidnight(addDays(today, 1), tz).toISOString();

  const [{ data: statsRaw, error }, { data: sessions }, { data: overdue }] = await Promise.all([
    supabase.rpc("dashboard_stats", { p_academy: academy.id }),
    supabase
      .from("class_sessions")
      .select("id, starts_at, ends_at, status, batch:batches(name, room), teacher:teachers(name)")
      .eq("academy_id", academy.id)
      .gte("starts_at", dayStart)
      .lt("starts_at", dayEnd)
      .order("starts_at"),
    supabase
      .from("invoices")
      .select("id, number, due_date, total_paise, paid_paise, student:students(id, name)")
      .eq("academy_id", academy.id)
      .in("status", ["issued", "partially_paid"])
      .lt("due_date", today)
      .order("due_date")
      .limit(6),
  ]);
  if (error) throw error;
  const s = statsRaw as unknown as Stats;

  const kpis = [
    { label: "Active students", value: String(s.active_students) },
    { label: "Collected this month", value: formatINR(s.collected_this_month_paise) },
    { label: "Outstanding", value: formatINR(s.outstanding_paise) },
    { label: "Overdue", value: formatINR(s.overdue_paise), sub: `${s.overdue_count} invoices`, alert: s.overdue_count > 0 },
    { label: "Attendance (30 days)", value: s.attendance_rate_30d == null ? "—" : `${s.attendance_rate_30d}%` },
    { label: "Makeup credits open", value: String(s.makeup_credits_available) },
  ];

  return (
    <>
      <PageHeader title="Dashboard" subtitle={formatDate(today)} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {kpis.map((k) => (
          <div key={k.label} className="card">
            <div className="text-xs font-medium text-zinc-500">{k.label}</div>
            <div className={`mt-1 text-2xl font-semibold tabular-nums ${k.alert ? "text-red-600" : ""}`}>{k.value}</div>
            {k.sub && <div className="mt-0.5 text-xs text-zinc-500">{k.sub}</div>}
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="card">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Today&apos;s classes</h2>
            <Link href="/schedule" className="link text-sm">Full schedule →</Link>
          </div>
          {!sessions?.length ? (
            <Empty>No classes today.</Empty>
          ) : (
            <ul className="divide-y divide-zinc-100">
              {sessions.map((x) => (
                <li key={x.id}>
                  <Link href={`/sessions/${x.id}`} className="flex items-center justify-between py-2.5 hover:bg-zinc-50">
                    <div>
                      <div className="text-sm font-medium">{x.batch?.name}</div>
                      <div className="text-xs text-zinc-500">
                        {formatTime(x.starts_at, tz)} · {x.teacher?.name ?? "No teacher"}{x.batch?.room ? ` · ${x.batch.room}` : ""}
                      </div>
                    </div>
                    <Badge tone={x.status === "completed" ? "green" : x.status === "cancelled" ? "gray" : "blue"}>{x.status}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Overdue fees</h2>
            <Link href="/fees?filter=overdue" className="link text-sm">All overdue →</Link>
          </div>
          {!overdue?.length ? (
            <Empty>Nothing overdue. 🎉</Empty>
          ) : (
            <table className="table">
              <tbody>
                {overdue.map((i) => (
                  <tr key={i.id}>
                    <td>
                      <Link href={`/students/${i.student?.id}`} className="link">{i.student?.name}</Link>
                      <div className="text-xs text-zinc-500">{i.number} · due {formatDate(i.due_date)}</div>
                    </td>
                    <td className="text-right font-medium tabular-nums">{formatINR(i.total_paise - i.paid_paise)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </>
  );
}
