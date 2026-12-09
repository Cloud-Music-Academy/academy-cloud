// Security checks against LOCAL Supabase. Run after `npm run seed`: npm run test:rls
// Verifies tenant isolation and role limits through the public API.
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
if (!url || !/127\.0\.0\.1|localhost/.test(url)) throw new Error("local Supabase only");
const pub = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const admin = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const client = () => createClient(url, pub, { auth: { persistSession: false } });

let failures = 0;
const check = (name, pass, detail = "") => {
  if (!pass) failures++;
  console.log(`${pass ? "  ok  " : " FAIL "} ${name}${pass ? "" : `  → ${detail}`}`);
};
async function user(email) {
  const { data: list } = await admin.auth.admin.listUsers();
  const old = list.users.find((u) => u.email === email);
  if (old) {
    const { data: owned } = await admin.from("academies").select("id").eq("created_by", old.id);
    for (const a of owned ?? []) await admin.from("academies").delete().eq("id", a.id);
    await admin.auth.admin.deleteUser(old.id);
  }
  const { data, error } = await admin.auth.admin.createUser({ email, password: "test-password", email_confirm: true });
  if (error) throw error;
  const c = client();
  await c.auth.signInWithPassword({ email, password: "test-password" });
  return { c, id: data.user.id };
}

const owner = client();
await owner.auth.signInWithPassword({ email: "owner@demo.test", password: "demo-password" });
const { data: [academy] } = await owner.from("academies").select("id");
const A = academy.id;
const { data: [student] } = await owner.from("students").select("id").limit(1);
const { data: teachers } = await owner.from("teachers").select("id, name").order("name");
const { data: [invoice] } = await owner.from("invoices").select("id").limit(1);

console.log("\nAnonymous visitor");
const anon = client();
check("sees no students", (await anon.from("students").select("id")).data?.length === 0);
check("sees no invoices", (await anon.from("invoices").select("id")).data?.length === 0);
check("cannot create an academy", Boolean((await anon.rpc("create_academy", { p_name: "x" })).error));

console.log("\nOwner of a different academy");
const other = await user("other-owner@demo.test");
const { data: B } = await other.c.rpc("create_academy", { p_name: "Rival Academy" });
check("sees only their own academy", (await other.c.from("academies").select("id")).data?.every((a) => a.id === B));
check("sees none of Harmony's students", (await other.c.from("students").select("id").eq("academy_id", A)).data?.length === 0);
check("sees none of Harmony's invoices", (await other.c.from("invoices").select("id").eq("academy_id", A)).data?.length === 0);
check("cannot add a student to Harmony", Boolean((await other.c.from("students").insert({ academy_id: A, name: "Intruder" })).error));
check("cannot edit a Harmony student", ((await other.c.from("students").update({ name: "Hacked" }).eq("id", student.id).select("id")).data ?? []).length === 0);
check("cannot run Harmony's billing", Boolean((await other.c.rpc("generate_invoices", { p_academy: A, p_month: "2026-12-01" })).error));
check("cannot read Harmony's dashboard", Boolean((await other.c.rpc("dashboard_stats", { p_academy: A })).error));
check("cannot record a payment on a Harmony invoice", Boolean((await other.c.from("payments").insert({ academy_id: B, invoice_id: invoice.id, amount_paise: 100, method: "cash" })).error));
check("cannot make themselves a member of Harmony", Boolean((await other.c.from("academy_members").insert({ academy_id: A, user_id: other.id, role: "owner" })).error));
const { data: [bCourse] } = await other.c.from("courses").insert({ academy_id: B, name: "C", instrument: "X" }).select("id");
const { data: [bBatch] } = await other.c.from("batches").insert({ academy_id: B, name: "B", course_id: bCourse.id }).select("id");
check("cannot enroll a Harmony student in their own batch", Boolean((await other.c.from("enrollments").insert({ academy_id: B, student_id: student.id, batch_id: bBatch.id })).error));

console.log("\nTeacher at Harmony (Meera)");
const t = await user("meera@demo.test");
const meera = teachers.find((x) => x.name.startsWith("Meera"));
const rahul = teachers.find((x) => x.name.startsWith("Rahul"));
await owner.from("academy_members").insert({ academy_id: A, user_id: t.id, role: "teacher" });
await owner.from("teachers").update({ user_id: t.id }).eq("id", meera.id);
check("can see students", (await t.c.from("students").select("id")).data?.length > 0);
check("cannot see invoices", (await t.c.from("invoices").select("id")).data?.length === 0);
check("cannot see payments", (await t.c.from("payments").select("id")).data?.length === 0);
check("cannot add students", Boolean((await t.c.from("students").insert({ academy_id: A, name: "X" })).error));
check("cannot promote themselves", ((await t.c.from("academy_members").update({ role: "owner" }).eq("user_id", t.id).select("role")).data ?? []).length === 0);
check("dashboard hides money figures", (await t.c.rpc("dashboard_stats", { p_academy: A })).data?.outstanding_paise === null);
const { data: [mine] } = await owner.from("class_sessions").select("id").eq("teacher_id", meera.id).eq("status", "scheduled").limit(1);
const { data: [theirs] } = await owner.from("class_sessions").select("id").eq("teacher_id", rahul.id).limit(1);
const mark = (session) => t.c.from("attendance").upsert({ academy_id: A, session_id: session, student_id: student.id, status: "excused" }, { onConflict: "session_id,student_id" });
const before = (await owner.from("makeup_credits").select("id").eq("student_id", student.id)).data.length;
check("can mark attendance for her own class", !(await mark(mine.id)).error);
check("excused absence created a makeup credit", (await owner.from("makeup_credits").select("id").eq("student_id", student.id)).data.length === before + 1);
await t.c.from("attendance").update({ status: "present" }).eq("session_id", mine.id).eq("student_id", student.id);
check("changing it to present removed the credit", (await owner.from("makeup_credits").select("id").eq("student_id", student.id)).data.length === before);
check("cannot mark attendance for another teacher's class", Boolean((await mark(theirs.id)).error));

console.log("\nPayments keep invoices in sync");
const { data: [open] } = await owner.from("invoices").select("id, total_paise").eq("status", "issued").limit(1);
await owner.from("payments").insert({ academy_id: A, invoice_id: open.id, amount_paise: 1000, method: "cash" });
check("part payment → partially_paid", (await owner.from("invoices").select("status").eq("id", open.id).single()).data.status === "partially_paid");
await owner.from("payments").insert({ academy_id: A, invoice_id: open.id, amount_paise: open.total_paise - 1000, method: "upi", provider_ref: "UPI-TEST-1" });
check("full payment → paid", (await owner.from("invoices").select("status").eq("id", open.id).single()).data.status === "paid");
check("duplicate payment reference is rejected", (await owner.from("payments").insert({ academy_id: A, invoice_id: open.id, amount_paise: 1, method: "upi", provider_ref: "UPI-TEST-1" })).error?.code === "23505");

// Clean up test users (the demo data stays; re-run `npm run seed` for a pristine copy).
await admin.from("academies").delete().eq("id", B);
await admin.auth.admin.deleteUser(other.id);
await admin.auth.admin.deleteUser(t.id);

console.log(failures ? `\n${failures} check(s) FAILED` : "\nAll checks passed");
process.exit(failures ? 1 : 0);
