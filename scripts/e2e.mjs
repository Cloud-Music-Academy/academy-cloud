// End-to-end browser test of the whole Phase 1 flow, as a brand-new academy owner.
// Needs `npm run dev` and local Supabase. Run: npm run test:e2e
// Uses your installed Google Chrome (no browser download).
import { chromium } from "playwright-core";
import { createClient } from "@supabase/supabase-js";

const BASE = process.env.SMOKE_BASE_URL ?? "http://localhost:3000";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
if (!/127\.0\.0\.1|localhost/.test(url)) throw new Error("local Supabase only");
const admin = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const EMAIL = "e2e-owner@demo.test";

async function cleanup() {
  const { data } = await admin.auth.admin.listUsers();
  const u = data.users.find((x) => x.email === EMAIL);
  if (!u) return;
  const { data: owned } = await admin.from("academies").select("id").eq("created_by", u.id);
  for (const a of owned ?? []) {
    await admin.from("payments").delete().eq("academy_id", a.id);
    await admin.from("invoices").delete().eq("academy_id", a.id);
    await admin.from("academies").delete().eq("id", a.id);
  }
  await admin.auth.admin.deleteUser(u.id);
}
await cleanup();

const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const consoleErrors = [];
page.on("console", (m) => m.type() === "error" && consoleErrors.push(m.text()));
page.on("pageerror", (e) => consoleErrors.push(String(e)));

let step = 0;
const done = (msg) => console.log(`  ok   ${++step}. ${msg}`);
const see = (text) => page.getByText(text, { exact: false }).first().waitFor({ timeout: 15_000 });
const card = (heading) => page.locator("section, aside").filter({ has: page.getByRole("heading", { name: heading, exact: true }) }).first();
const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date(new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }) + "T00:00:00Z").getUTCDay()];

try {
  await page.goto(`${BASE}/dashboard`);
  await page.waitForURL("**/login");
  done("signed-out visitor is sent to /login");

  await page.getByRole("button", { name: "Create an account" }).click();
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Password").fill("e2e-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL("**/onboarding");
  await page.getByLabel("Academy name").fill("E2E Music Academy");
  await page.getByLabel("City").fill("Kochi");
  await page.getByRole("button", { name: "Create academy" }).click();
  await page.waitForURL("**/dashboard");
  await see("Active students");
  done("sign-up → onboarding → dashboard");

  await page.goto(`${BASE}/teachers`);
  await page.getByLabel("Name *").fill("Test Teacher");
  await page.getByLabel("Email (needed for a login)").fill("e2e-teacher@demo.test");
  await page.getByRole("button", { name: "Add teacher" }).click();
  await see("Added Test Teacher");
  done("add teacher");

  await page.goto(`${BASE}/fees/plans`);
  await page.getByLabel("Name *").fill("Monthly group");
  await page.getByLabel("Amount (₹) *").fill("2,500");
  await page.getByRole("button", { name: "Add plan" }).click();
  await see("Added Monthly group");
  done("add fee plan (₹2,500/month)");

  await page.goto(`${BASE}/batches`);
  await page.getByLabel("Course name *").fill("Keyboard Basics");
  await page.getByLabel("Instrument *").fill("Keyboard");
  await page.getByRole("button", { name: "Add course" }).click();
  await see("Added course Keyboard Basics");
  await page.getByLabel("Batch name *").fill("Keys Evening");
  await page.getByLabel("Teacher").selectOption({ label: "Test Teacher" });
  await page.getByLabel("Capacity").fill("1");
  await card("New batch").getByText(weekday, { exact: true }).click();
  await page.getByLabel("Start time").fill("23:30");
  await page.getByRole("button", { name: "Create batch" }).click();
  await see("scheduled the next 4 weeks");
  done(`create course + batch with a ${weekday} 23:30 slot`);

  await page.goto(`${BASE}/students`);
  const add = card("Add student");
  await add.getByLabel("Student name *").fill("Asha Menon");
  await add.locator('input[name="guardian_name"]').fill("Latha Menon");
  await add.locator('input[name="guardian_phone"]').fill("98765 12345");
  await add.getByLabel("Agreed to WhatsApp updates").check();
  await add.getByRole("button", { name: "Add student" }).click();
  await see("Added Asha Menon");
  await add.getByLabel("Student name *").fill("Second Student");
  await add.getByRole("button", { name: "Add student" }).click();
  await see("Added Second Student");
  done("add two students (one with guardian + WhatsApp opt-in)");

  await page.getByRole("link", { name: "Asha Menon" }).click();
  await page.waitForURL("**/students/*");
  await see("+919876512345"); // phone normalised to E.164
  const enrol = card("Enrollments");
  await enrol.locator('select[name="batch_id"]').selectOption({ label: "Keys Evening" });
  await enrol.locator('select[name="fee_plan_id"]').selectOption({ index: 1 });
  await enrol.getByRole("button", { name: "Enroll" }).click();
  await see("Enrolled");
  done("enroll student with fee plan; guardian phone normalised");

  await page.goto(`${BASE}/students`);
  await page.getByRole("link", { name: "Second Student" }).click();
  await page.waitForURL("**/students/*");
  const enrol2 = card("Enrollments");
  await enrol2.locator('select[name="batch_id"]').selectOption({ label: "Keys Evening" });
  await enrol2.getByRole("button", { name: "Enroll" }).click();
  await see("Keys Evening is full");
  done("capacity limit blocks a second enrollment");

  await page.goto(`${BASE}/schedule`);
  await page.getByRole("link", { name: /Keys Evening/ }).first().click();
  await page.waitForURL("**/sessions/*");
  await page.setViewportSize({ width: 390, height: 844 }); // phone
  await page.locator("label").filter({ hasText: "Excused" }).click();
  await page.screenshot({ path: "scripts/shots/attendance-mobile.png", fullPage: true });
  await page.getByRole("button", { name: "Save attendance" }).click();
  await see("1 makeup credit issued");
  await page.setViewportSize({ width: 1280, height: 900 });
  done("mark attendance on a phone-sized screen; excused → makeup credit");

  await page.goto(`${BASE}/fees`);
  await page.getByRole("button", { name: "Generate invoices" }).click();
  await see("Created 1 invoice");
  await page.getByRole("button", { name: "Generate invoices" }).click();
  await see("No new invoices");
  done("monthly billing creates 1 invoice; running it again creates none");

  await page.goto(`${BASE}/fees`);
  await page.getByRole("link", { name: /^INV-/ }).first().click();
  await page.waitForURL("**/fees/*");
  await page.getByRole("button", { name: "Create payment link" }).click();
  await see("rzp.io/dev/"); // placeholder link shown in place of the button
  await page.getByRole("button", { name: "Send WhatsApp reminder" }).click();
  await see("WhatsApp not configured");
  done("payment link + WhatsApp reminder (dev mode: logged, not sent)");

  await page.getByLabel("Amount (₹)").fill("5000");
  await page.getByRole("button", { name: "Record payment" }).click();
  await see("Only ₹2,500 is due");
  await page.getByLabel("Amount (₹)").fill("1000");
  await page.getByRole("button", { name: "Record payment" }).click();
  await see("Recorded ₹1,000");
  await see("partially paid");
  await page.getByLabel("Amount (₹)").fill("1500");
  await page.getByLabel("Method").selectOption("cash");
  await page.getByRole("button", { name: "Record payment" }).click();
  await page.locator("h1 + p").getByText("paid", { exact: true }).waitFor({ timeout: 15_000 });
  done("over-payment refused; part payment → partially paid; rest → paid");

  await page.goto(`${BASE}/dashboard`);
  await see("₹2,500"); // collected this month
  await page.screenshot({ path: "scripts/shots/dashboard.png", fullPage: true });
  done("dashboard shows ₹2,500 collected");

  await page.goto(`${BASE}/teachers`);
  await page.getByRole("button", { name: "Create login" }).click();
  await see("temporary password");
  const msg = await page.getByText("temporary password").first().innerText();
  const tempPassword = msg.match(/temporary password (\S+)/)[1];
  await page.goto(`${BASE}/account`);
  await page.getByRole("button", { name: "Sign out" }).last().click();
  await page.waitForURL("**/login");
  await page.getByLabel("Email").fill("e2e-teacher@demo.test");
  await page.getByLabel("Password").fill(tempPassword);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/schedule"); // teachers are bounced off the dashboard
  await see("Your classes this week");
  if (await page.getByRole("link", { name: "Fees" }).count()) throw new Error("teacher can see the Fees nav link");
  await page.goto(`${BASE}/fees`);
  await page.waitForURL("**/schedule");
  done("teacher login works; teacher sees own schedule and is kept out of Fees");

  const real = consoleErrors.filter((e) => !/favicon|Download the React DevTools/.test(e));
  if (real.length) throw new Error(`browser console errors:\n${real.join("\n")}`);
  done("no browser console errors");
  console.log("\nAll end-to-end steps passed");
} catch (e) {
  await page.screenshot({ path: "scripts/shots/failure.png", fullPage: true }).catch(() => {});
  console.error(`\n FAIL  at step ${step + 1}: ${e.message}\n(screenshot: scripts/shots/failure.png, url: ${page.url()})`);
  process.exitCode = 1;
} finally {
  await browser.close();
  const { data } = await admin.auth.admin.listUsers();
  const t = data.users.find((x) => x.email === "e2e-teacher@demo.test");
  if (t) await admin.auth.admin.deleteUser(t.id);
  await cleanup();
}
