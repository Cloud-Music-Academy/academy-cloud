// Demo data for LOCAL development. Run: npm run seed
// Creates owner@demo.test / demo-password and a sample academy, acting as that
// user through the public API — so it also exercises RLS and the RPCs.
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
if (!url || !/127\.0\.0\.1|localhost/.test(url)) {
  console.error("Refusing to seed: NEXT_PUBLIC_SUPABASE_URL is not a local Supabase instance.");
  process.exit(1);
}
const EMAIL = "owner@demo.test";
const PASSWORD = "demo-password";

const admin = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const db = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });

const must = ({ data, error }, what) => {
  if (error) throw new Error(`${what}: ${error.message}`);
  return data;
};
const iso = (offsetDays = 0) => new Date(Date.now() + offsetDays * 86_400_000).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

// Fresh start: remove the previous demo user (cascades to their academy data).
const existing = must(await admin.auth.admin.listUsers(), "list users").users.find((u) => u.email === EMAIL);
if (existing) {
  const { data: owned } = await admin.from("academies").select("id").eq("created_by", existing.id);
  for (const a of owned ?? []) {
    await admin.from("payments").delete().eq("academy_id", a.id);
    await admin.from("invoices").delete().eq("academy_id", a.id);
    must(await admin.from("academies").delete().eq("id", a.id), "delete old academy");
  }
  must(await admin.auth.admin.deleteUser(existing.id), "delete old user");
}
must(await admin.auth.admin.createUser({ email: EMAIL, password: PASSWORD, email_confirm: true }), "create user");
must(await db.auth.signInWithPassword({ email: EMAIL, password: PASSWORD }), "sign in");

const academy = must(await db.rpc("create_academy", { p_name: "Harmony School of Music", p_city: "Bengaluru", p_phone: "+919876500000" }), "create academy");
const A = { academy_id: academy };

const teachers = must(await db.from("teachers").insert([
  { ...A, name: "Meera Iyer", phone: "+919876500001", email: "meera@demo.test", instruments: ["Keyboard", "Piano"] },
  { ...A, name: "Rahul D'Souza", phone: "+919876500002", email: "rahul@demo.test", instruments: ["Guitar"] },
]).select("id, name"), "teachers");

const courses = must(await db.from("courses").insert([
  { ...A, name: "Keyboard — Trinity Grade 2", instrument: "Keyboard", level: "Grade 2", duration_min: 60 },
  { ...A, name: "Guitar — Beginners", instrument: "Guitar", level: "Beginner", duration_min: 45 },
]).select("id, name"), "courses");

const plans = must(await db.from("fee_plans").insert([
  { ...A, name: "Group — monthly", amount_paise: 250000, billing_cycle: "monthly" },
  { ...A, name: "1:1 — monthly", amount_paise: 600000, billing_cycle: "monthly" },
]).select("id, name"), "fee plans");

const today = new Date(`${iso()}T00:00:00Z`).getUTCDay();
const batches = must(await db.from("batches").insert([
  { ...A, name: "Keyboard Grade 2 — Group", course_id: courses[0].id, teacher_id: teachers[0].id, kind: "group", capacity: 8, room: "Room 1" },
  { ...A, name: "Guitar Beginners — Group", course_id: courses[1].id, teacher_id: teachers[1].id, kind: "group", capacity: 6, room: "Room 2" },
  { ...A, name: "Piano 1:1 — Ananya", course_id: courses[0].id, teacher_id: teachers[0].id, kind: "one_on_one", capacity: 1 },
], { defaultToNull: false }).select("id, name"), "batches");

must(await db.from("batch_slots").insert([
  { ...A, batch_id: batches[0].id, weekday: today, start_time: "17:00", duration_min: 60 },
  { ...A, batch_id: batches[0].id, weekday: (today + 3) % 7, start_time: "17:00", duration_min: 60 },
  { ...A, batch_id: batches[1].id, weekday: (today + 1) % 7, start_time: "18:00", duration_min: 45 },
  { ...A, batch_id: batches[2].id, weekday: today, start_time: "10:00", duration_min: 45 },
]), "slots");

const guardians = must(await db.from("guardians").insert([
  { ...A, name: "Priya Sharma", phone: "+919876511111", relation: "Mother", whatsapp_opt_in: true, consent_at: new Date().toISOString() },
  { ...A, name: "Vikram Nair", phone: "+919876522222", relation: "Father", whatsapp_opt_in: true, consent_at: new Date().toISOString() },
  { ...A, name: "Sunita Rao", phone: "+919876533333", relation: "Mother", whatsapp_opt_in: false },
], { defaultToNull: false }).select("id"), "guardians");

const students = must(await db.from("students").insert([
  { ...A, name: "Aarav Sharma", dob: "2014-06-21", guardian_id: guardians[0].id, joined_on: iso(-120) },
  { ...A, name: "Diya Sharma", dob: "2016-02-10", guardian_id: guardians[0].id, joined_on: iso(-120) },
  { ...A, name: "Kabir Nair", dob: "2013-11-03", guardian_id: guardians[1].id, joined_on: iso(-90) },
  { ...A, name: "Ananya Rao", dob: "2012-08-15", guardian_id: guardians[2].id, joined_on: iso(-60) },
  { ...A, name: "Rohan Mehta", phone: "+919876544444", whatsapp_opt_in: true, joined_on: iso(-45) },
  { ...A, name: "Ishita Verma", phone: "+919876555555", joined_on: iso(-30) },
], { defaultToNull: false }).select("id, name"), "students");

const enroll = (s, b, p) => ({ ...A, student_id: students[s].id, batch_id: batches[b].id, fee_plan_id: plans[p].id, start_date: iso(-45) });
must(await db.from("enrollments").insert([enroll(0, 0, 0), enroll(1, 0, 0), enroll(2, 0, 0), enroll(4, 1, 0), enroll(5, 1, 0), enroll(3, 2, 1)]), "enrollments");

// Sessions: last 2 weeks (to show history) and next 4.
const made = must(await db.rpc("generate_sessions", { p_academy: academy, p_from: iso(-14), p_to: iso(28) }), "generate sessions");

// Mark a past Keyboard class: one excused absence → makeup credit.
const past = must(await db.from("class_sessions").select("id").eq("batch_id", batches[0].id).lt("starts_at", new Date().toISOString()).order("starts_at", { ascending: false }).limit(1), "past session")[0];
if (past) {
  must(await db.from("attendance").insert([
    { ...A, session_id: past.id, student_id: students[0].id, status: "present" },
    { ...A, session_id: past.id, student_id: students[1].id, status: "excused" },
    { ...A, session_id: past.id, student_id: students[2].id, status: "late" },
  ]), "attendance");
  must(await db.from("class_sessions").update({ status: "completed" }).eq("id", past.id), "complete session");
}

// Invoices: last month (some paid, the rest now overdue) and this month.
const lastMonth = new Date(); lastMonth.setDate(1); lastMonth.setMonth(lastMonth.getMonth() - 1);
const billedLast = must(await db.rpc("generate_invoices", { p_academy: academy, p_month: lastMonth.toISOString().slice(0, 10) }), "invoices (last month)");
const billedNow = must(await db.rpc("generate_invoices", { p_academy: academy, p_month: iso() }), "invoices (this month)");
const again = must(await db.rpc("generate_invoices", { p_academy: academy, p_month: iso() }), "invoices (rerun)");

const old = must(await db.from("invoices").select("id, total_paise, student_id").eq("period_start", `${lastMonth.toISOString().slice(0, 8)}01`).order("number"), "old invoices");
// Back-date last month's due dates so unpaid ones show as overdue.
must(await db.from("invoices").update({ due_date: iso(-20), issue_date: iso(-35) }).in("id", old.map((i) => i.id)), "backdate");
must(await db.from("payments").insert(old.slice(0, 4).map((i) => ({ ...A, invoice_id: i.id, amount_paise: i.total_paise, method: "upi", paid_at: new Date(Date.now() - 22 * 86_400_000).toISOString() }))), "payments");
if (old[4]) must(await db.from("payments").insert({ ...A, invoice_id: old[4].id, amount_paise: 100000, method: "cash" }), "part payment");

const stats = must(await db.rpc("dashboard_stats", { p_academy: academy }), "stats");
const credits = must(await db.from("makeup_credits").select("id"), "credits");

console.log(`
Seeded "Harmony School of Music"
  sessions generated ........ ${made}
  invoices last/this month .. ${billedLast} / ${billedNow}  (re-run created ${again}; expected 0)
  makeup credits ............ ${credits.length}  (expected 1)
  dashboard ................. ${JSON.stringify(stats)}

Sign in at http://localhost:3000/login
  email:    ${EMAIL}
  password: ${PASSWORD}
`);
