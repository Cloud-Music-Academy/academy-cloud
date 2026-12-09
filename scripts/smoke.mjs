// Page smoke test. Needs `npm run dev` + `npm run seed`. Run: npm run test:smoke
// Signs in as the demo owner, then loads every screen and checks for expected content.
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";

const BASE = process.env.SMOKE_BASE_URL ?? "http://localhost:3000";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const pub = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

// Sign in through @supabase/ssr so we get cookies in exactly the format the app reads.
const jar = new Map();
const ssr = createServerClient(url, pub, {
  cookies: { getAll: () => [...jar].map(([name, value]) => ({ name, value })), setAll: (cs) => cs.forEach((c) => jar.set(c.name, c.value)) },
});
const { error } = await ssr.auth.signInWithPassword({ email: "owner@demo.test", password: "demo-password" });
if (error) throw error;
const cookie = [...jar].map(([k, v]) => `${k}=${v}`).join("; ");

const db = createClient(url, pub, { auth: { persistSession: false } });
await db.auth.signInWithPassword({ email: "owner@demo.test", password: "demo-password" });
const one = async (table) => (await db.from(table).select("id").limit(1)).data[0].id;

const pages = [
  ["/dashboard", "Active students"],
  ["/schedule", "Generate next 4 weeks"],
  ["/students", "Aarav Sharma"],
  [`/students/${await one("students")}`, "Enrollments"],
  ["/students/import", "Download template"],
  ["/batches", "Keyboard Grade 2"],
  [`/batches/${await one("batches")}`, "Weekly slots"],
  ["/teachers", "Meera Iyer"],
  [`/sessions/${await one("class_sessions")}`, "Register"],
  ["/fees", "Monthly billing"],
  ["/fees/plans", "Group — monthly"],
  ["/fees/new", "One-off invoice"],
  [`/fees/${await one("invoices")}`, "Balance"],
  ["/settings", "Integrations"],
  ["/account", "Change password"],
];

let failures = 0;
for (const [path, expected] of pages) {
  const res = await fetch(BASE + path, { headers: { cookie }, redirect: "manual" });
  const html = await res.text();
  const pass = res.status === 200 && html.includes(expected) && !html.includes("Application error");
  if (!pass) failures++;
  console.log(`${pass ? "  ok  " : " FAIL "} ${res.status} ${path}${pass ? "" : `  → expected "${expected}"`}`);
}
console.log(failures ? `\n${failures} page(s) FAILED` : "\nAll pages render");
process.exit(failures ? 1 : 0);
