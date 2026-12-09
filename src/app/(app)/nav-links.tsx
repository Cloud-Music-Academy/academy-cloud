"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/dashboard", label: "Dashboard", staff: true },
  { href: "/schedule", label: "Schedule", staff: false },
  { href: "/students", label: "Students", staff: false },
  { href: "/batches", label: "Batches", staff: true },
  { href: "/teachers", label: "Teachers", staff: true },
  { href: "/fees", label: "Fees", staff: true },
  { href: "/settings", label: "Settings", staff: true },
  { href: "/account", label: "Account", staff: false },
];

export function NavLinks({ isStaff }: { isStaff: boolean }) {
  const pathname = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto md:flex-col">
      {ITEMS.filter((i) => isStaff || !i.staff).map((i) => {
        const active = pathname === i.href || pathname.startsWith(`${i.href}/`);
        return (
          <Link
            key={i.href}
            href={i.href}
            className={`rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap ${
              active ? "bg-brand-50 text-brand-700" : "text-zinc-600 hover:bg-zinc-100"
            }`}
          >
            {i.label}
          </Link>
        );
      })}
    </nav>
  );
}
