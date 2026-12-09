# MusicAcademy Cloud — Phase 1

Admin tool for music academies: students and guardians, batches and weekly
schedules, attendance with makeup credits, fee plans, invoices, payments and
WhatsApp fee reminders. Built for India (₹, GST, UPI, IST).

**Stack:** Next.js 16 (App Router, Server Actions) · TypeScript · Tailwind 4 ·
Supabase (Postgres, Auth, Row-Level Security) · Razorpay · WhatsApp Cloud API.

## Run it locally

Needs Node 20+ and Docker Desktop running.

```bash
npm install
npm run db:start      # local Supabase (first run downloads images)
cp .env.example .env.local   # then paste the keys printed by `npx supabase status`
npm run seed          # demo academy: owner@demo.test / demo-password
npm run dev           # http://localhost:3000
```

Supabase Studio (database browser) is at http://127.0.0.1:54323.

## What's in Phase 1

| Area | What it does |
|---|---|
| Sign-up & onboarding | Email + password; first sign-in creates the academy and makes you its owner |
| Students | Add, search, edit, CSV import; guardian with WhatsApp opt-in and parental-consent flags |
| Teachers | Add teachers; owner can create a login (temporary password shown once) |
| Batches | Courses, group or 1:1 batches, capacity, weekly slots, enrollments with a fee plan |
| Schedule | Classes generated from weekly slots (4 weeks ahead), one-off classes, cancel/restore |
| Attendance | Phone-friendly register: present / late / absent / excused |
| Makeup credits | An excused absence issues a credit (default 30 days); use it to seat the student in another class |
| Fees | Fee plans (monthly / quarterly / one-time, optional GST), monthly invoice run, one-off invoices |
| Payments | Record UPI/cash/bank payments; Razorpay payment links; webhook records online payments |
| Reminders | WhatsApp reminder per invoice, plus a daily job (3 days before due, then every 3 days) |
| Dashboard | Active students, collected this month, outstanding, overdue, attendance rate, today's classes |

Roles: **owner** and **admin** see everything; **teacher** sees students and
their own schedule, marks attendance for their own classes, and never sees fees.

## Project layout

```
supabase/migrations/     schema, RLS policies, database functions (source of truth for rules)
src/proxy.ts             session refresh + redirect to /login (Next 16's name for middleware)
src/lib/dal.ts           requireAcademy() / requireStaff(): every page and action starts here
src/lib/supabase/        server client (user, RLS on) · admin client (service role, RLS off)
src/lib/integrations/    razorpay.ts · whatsapp.ts (both run in a logged "dev mode" without keys)
src/lib/reminders.ts     payment-link + fee-reminder logic shared by the UI and the daily job
src/app/(app)/           signed-in screens; each folder has page.tsx, actions.ts, loading.tsx
src/app/api/             webhooks/razorpay · cron/daily
scripts/                 seed + tests
```

Rules that matter live in the database, not the UI: tenant isolation and roles
(RLS), makeup-credit issue/consume (trigger on `attendance`), invoice status
(trigger on `payments`), gap-free invoice numbers and no double billing
(`generate_invoices`). Money is stored in paise as integers.

## Tests

```bash
npm run test:rls      # 26 checks: tenant isolation, teacher limits, payment sync (needs seed)
npm run test:smoke    # every page renders for the demo owner (needs dev server + seed)
npm run test:e2e      # full flow in headless Chrome: sign-up → batch → attendance → billing → payment
npm run typecheck && npm run lint
```

`test:rls` changes the demo data; run `npm run seed` afterwards for a clean copy.

## After changing the schema

```bash
npm run db:reset && npm run db:types && npm run seed
```

## Going live — still to do

Nothing below is set up yet. Each needs an account that only you can create.

1. **Supabase project** in Mumbai (`ap-south-1`): `npx supabase link`, `npx supabase db push`.
   Turn on email confirmation and set up SMTP for auth emails.
2. **Vercel**: deploy, set every variable from `.env.example`. `vercel.json` already
   schedules `/api/cron/daily` at 10:00 IST.
3. **Razorpay**: add `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`; create a webhook to
   `https://<your-domain>/api/webhooks/razorpay` for `payment_link.paid` and put its
   secret in `RAZORPAY_WEBHOOK_SECRET`. Untested against the real API — do one live
   ₹1 payment before trusting it.
4. **WhatsApp Cloud API**: add `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, and get
   a template named `fee_reminder` approved with this body (7 variables):

   > Hi {{1}}, this is a reminder that a fee of {{2}} for {{3}} ({{4}}) at {{5}} is due on {{6}}. Pay here: {{7}}

   Also untested against the real API.

## Known gaps (deliberately left for later)

- Phone-OTP login (needs an SMS provider); today it is email + password.
- Printable/PDF GST invoice and receipt.
- Parent/student app, practice tracking, assessments (Phase 2–3).
- Automatic monthly billing: today the owner clicks "Generate invoices".
- A class cancelled by the academy does not issue makeup credits automatically.
- Consent is a recorded checkbox, not a verified parental-consent flow (DPDP Act).
