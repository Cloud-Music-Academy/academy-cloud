import type { ReactNode } from "react";

const BADGE_TONES = {
  gray: "bg-zinc-100 text-zinc-700",
  green: "bg-emerald-50 text-emerald-700",
  amber: "bg-amber-50 text-amber-800",
  red: "bg-red-50 text-red-700",
  blue: "bg-brand-50 text-brand-700",
} as const;

export function Badge({ tone = "gray", children }: { tone?: keyof typeof BADGE_TONES; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${BADGE_TONES[tone]}`}>
      {children}
    </span>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-zinc-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Field({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={className}>
      <span className="label">{label}</span>
      {children}
    </label>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="py-8 text-center text-sm text-zinc-500">{children}</p>;
}

export function Skeleton() {
  return (
    <div className="animate-pulse space-y-3">
      <div className="h-6 w-48 rounded bg-zinc-200" />
      <div className="h-32 rounded-xl bg-zinc-200" />
    </div>
  );
}

const INVOICE_TONE: Record<string, keyof typeof BADGE_TONES> = {
  paid: "green",
  partially_paid: "amber",
  issued: "blue",
  draft: "gray",
  void: "gray",
};

export function InvoiceStatus({ status, dueDate, today }: { status: string; dueDate: string; today: string }) {
  const overdue = (status === "issued" || status === "partially_paid") && dueDate < today;
  if (overdue) return <Badge tone="red">overdue</Badge>;
  return <Badge tone={INVOICE_TONE[status] ?? "gray"}>{status.replace("_", " ")}</Badge>;
}
