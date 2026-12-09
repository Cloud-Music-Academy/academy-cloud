import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/lib/dal";
import { PageHeader } from "@/components/ui";
import { Importer } from "./importer";

export const metadata: Metadata = { title: "Import students" };

export default async function ImportPage() {
  await requireStaff();
  return (
    <>
      <PageHeader title="Import students" subtitle="Bring your existing student list over from Excel." actions={<Link href="/students" className="btn">← Students</Link>} />
      <Importer />
    </>
  );
}
