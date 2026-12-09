import { Suspense } from "react";
import { requireAcademy } from "@/lib/dal";
import { NavLinks } from "./nav-links";

// Every screen here is per-user and per-academy, so nothing below is cached.
// Each route folder has a loading.tsx for an instant skeleton; the sidebar streams in once.

async function Sidebar() {
  const { academy, user, role, isStaff } = await requireAcademy();
  return (
    <>
      <div className="mb-4 px-1">
        <div className="text-sm font-semibold leading-tight">{academy.name}</div>
        <div className="text-xs text-zinc-500">{academy.city ?? "—"} · {role}</div>
      </div>
      <NavLinks isStaff={isStaff} />
      <form action="/auth/signout" method="post" className="mt-auto hidden pt-6 md:block">
        <div className="mb-2 truncate px-1 text-xs text-zinc-500">{user.email}</div>
        <button className="btn btn-sm w-full">Sign out</button>
      </form>
    </>
  );
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="min-h-screen md:flex">
      <aside className="flex flex-col border-b border-zinc-200 bg-white p-4 md:sticky md:top-0 md:h-screen md:w-56 md:border-r md:border-b-0">
        <div className="mb-4 flex items-center gap-2 px-1 text-sm font-semibold text-brand-700">🎹 MusicAcademy</div>
        <Suspense fallback={<div className="h-40 animate-pulse rounded-lg bg-zinc-100" />}>
          <Sidebar />
        </Suspense>
      </aside>
      <main className="min-w-0 flex-1 p-4 md:p-8">
        <div className="mx-auto max-w-6xl">
          {children}
        </div>
      </main>
    </div>
  );
}
