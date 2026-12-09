-- MusicAcademy Cloud — Phase 1 core schema
-- Multi-tenant: every business row carries academy_id; RLS restricts access
-- to members of that academy. Money is stored in paise (integer).

create extension if not exists pgcrypto;

-- ───────────────────────── Enums ─────────────────────────
create type member_role       as enum ('owner', 'admin', 'teacher');
create type student_status    as enum ('active', 'paused', 'left');
create type batch_kind        as enum ('group', 'one_on_one');
create type enrollment_status as enum ('active', 'paused', 'ended');
create type session_status    as enum ('scheduled', 'completed', 'cancelled');
create type attendance_status as enum ('present', 'late', 'absent', 'excused');
create type credit_status     as enum ('available', 'used', 'expired');
create type billing_cycle     as enum ('monthly', 'quarterly', 'one_time');
create type invoice_status    as enum ('draft', 'issued', 'partially_paid', 'paid', 'void');
create type payment_method    as enum ('upi', 'cash', 'card', 'bank_transfer', 'razorpay', 'other');
create type message_channel   as enum ('whatsapp', 'sms');
create type message_status    as enum ('queued', 'sent', 'failed', 'skipped');

-- ───────────────────────── Tenancy ─────────────────────────
create table academies (
  id            uuid primary key default gen_random_uuid(),
  name          text not null check (length(trim(name)) > 0),
  city          text,
  phone         text,
  email         text,
  address       text,
  gstin         text,
  timezone      text not null default 'Asia/Kolkata',
  -- Days a makeup credit stays valid after an excused absence.
  makeup_credit_validity_days int not null default 30 check (makeup_credit_validity_days > 0),
  -- Day of month invoices fall due.
  invoice_due_day int not null default 5 check (invoice_due_day between 1 and 28),
  invoice_prefix  text not null default 'INV',
  next_invoice_seq int not null default 1,
  created_by    uuid references auth.users(id) on delete set null,
  created_at    timestamptz not null default now()
);

create table academy_members (
  academy_id   uuid not null references academies(id) on delete cascade,
  user_id      uuid not null references auth.users(id) on delete cascade,
  role         member_role not null,
  created_at   timestamptz not null default now(),
  primary key (academy_id, user_id)
);
create index on academy_members (user_id);

-- ───────────────────────── People ─────────────────────────
create table teachers (
  id          uuid primary key default gen_random_uuid(),
  academy_id  uuid not null references academies(id) on delete cascade,
  user_id     uuid references auth.users(id) on delete set null, -- linked login, optional
  name        text not null,
  phone       text,
  email       text,
  instruments text[] not null default '{}',
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  unique (academy_id, user_id)
);
create index on teachers (academy_id);

create table guardians (
  id              uuid primary key default gen_random_uuid(),
  academy_id      uuid not null references academies(id) on delete cascade,
  name            text not null,
  phone           text,          -- E.164, e.g. +919876543210
  email           text,
  relation        text,
  whatsapp_opt_in boolean not null default false,
  -- DPDP Act 2023: verifiable parental consent for processing a minor's data.
  consent_at      timestamptz,
  created_at      timestamptz not null default now()
);
create index on guardians (academy_id);
create index on guardians (academy_id, phone);

create table students (
  id          uuid primary key default gen_random_uuid(),
  academy_id  uuid not null references academies(id) on delete cascade,
  guardian_id uuid references guardians(id) on delete set null,
  name        text not null,
  dob         date,
  phone       text,
  email       text,
  whatsapp_opt_in boolean not null default false, -- for adult students without a guardian
  status      student_status not null default 'active',
  joined_on   date not null default current_date,
  notes       text,
  created_at  timestamptz not null default now()
);
create index on students (academy_id, status);
create index on students (guardian_id);

-- ───────────────────────── Courses & batches ─────────────────────────
create table courses (
  id           uuid primary key default gen_random_uuid(),
  academy_id   uuid not null references academies(id) on delete cascade,
  name         text not null,          -- e.g. "Keyboard – Trinity Grade 3"
  instrument   text not null,          -- e.g. "Keyboard"
  level        text,
  duration_min int not null default 60 check (duration_min > 0),
  created_at   timestamptz not null default now()
);
create index on courses (academy_id);

create table fee_plans (
  id                uuid primary key default gen_random_uuid(),
  academy_id        uuid not null references academies(id) on delete cascade,
  name              text not null,
  amount_paise      int not null check (amount_paise >= 0),
  billing_cycle     billing_cycle not null default 'monthly',
  classes_per_cycle int,
  gst_rate          numeric(5,2) not null default 0 check (gst_rate >= 0 and gst_rate <= 28),
  active            boolean not null default true,
  created_at        timestamptz not null default now()
);
create index on fee_plans (academy_id);

create table batches (
  id          uuid primary key default gen_random_uuid(),
  academy_id  uuid not null references academies(id) on delete cascade,
  course_id   uuid not null references courses(id) on delete restrict,
  teacher_id  uuid references teachers(id) on delete set null,
  name        text not null,
  kind        batch_kind not null default 'group',
  capacity    int check (capacity is null or capacity > 0),
  room        text,
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);
create index on batches (academy_id);

-- Weekly recurrence: one row per weekday slot.
create table batch_slots (
  id           uuid primary key default gen_random_uuid(),
  academy_id   uuid not null references academies(id) on delete cascade,
  batch_id     uuid not null references batches(id) on delete cascade,
  weekday      smallint not null check (weekday between 0 and 6), -- 0 = Sunday
  start_time   time not null,
  duration_min int not null check (duration_min > 0),
  unique (batch_id, weekday, start_time)
);

create table enrollments (
  id           uuid primary key default gen_random_uuid(),
  academy_id   uuid not null references academies(id) on delete cascade,
  student_id   uuid not null references students(id) on delete cascade,
  batch_id     uuid not null references batches(id) on delete cascade,
  fee_plan_id  uuid references fee_plans(id) on delete set null,
  start_date   date not null default current_date,
  end_date     date,
  status       enrollment_status not null default 'active',
  created_at   timestamptz not null default now()
);
create unique index enrollments_one_active on enrollments (student_id, batch_id) where status = 'active';
create index on enrollments (academy_id, status);

-- ───────────────────────── Sessions & attendance ─────────────────────────
create table class_sessions (
  id          uuid primary key default gen_random_uuid(),
  academy_id  uuid not null references academies(id) on delete cascade,
  batch_id    uuid not null references batches(id) on delete cascade,
  teacher_id  uuid references teachers(id) on delete set null,
  slot_id     uuid references batch_slots(id) on delete set null,
  starts_at   timestamptz not null,
  ends_at     timestamptz not null check (ends_at > starts_at),
  status      session_status not null default 'scheduled',
  notes       text,
  created_at  timestamptz not null default now(),
  unique (batch_id, starts_at)
);
create index on class_sessions (academy_id, starts_at);

create table attendance (
  id          uuid primary key default gen_random_uuid(),
  academy_id  uuid not null references academies(id) on delete cascade,
  session_id  uuid not null references class_sessions(id) on delete cascade,
  student_id  uuid not null references students(id) on delete cascade,
  status      attendance_status not null,
  -- Set when the student attends as a makeup (not a regular enrollee).
  makeup_credit_id uuid,
  marked_by   uuid references auth.users(id) on delete set null,
  marked_at   timestamptz not null default now(),
  unique (session_id, student_id)
);
create index on attendance (academy_id, student_id);

create table makeup_credits (
  id                uuid primary key default gen_random_uuid(),
  academy_id        uuid not null references academies(id) on delete cascade,
  student_id        uuid not null references students(id) on delete cascade,
  source_session_id uuid references class_sessions(id) on delete set null,
  used_session_id   uuid references class_sessions(id) on delete set null,
  reason            text,
  status            credit_status not null default 'available',
  expires_on        date not null,
  created_at        timestamptz not null default now(),
  unique (student_id, source_session_id)
);
create index on makeup_credits (academy_id, student_id, status);

alter table attendance
  add constraint attendance_makeup_credit_fk
  foreign key (makeup_credit_id) references makeup_credits(id) on delete set null;

-- ───────────────────────── Billing ─────────────────────────
create table invoices (
  id                 uuid primary key default gen_random_uuid(),
  academy_id         uuid not null references academies(id) on delete cascade,
  student_id         uuid not null references students(id) on delete restrict,
  enrollment_id      uuid references enrollments(id) on delete set null,
  number             text not null,
  description        text not null,
  period_start       date,
  period_end         date,
  issue_date         date not null default current_date,
  due_date           date not null,
  subtotal_paise     int not null check (subtotal_paise >= 0),
  tax_paise          int not null default 0 check (tax_paise >= 0),
  total_paise        int not null,
  paid_paise         int not null default 0 check (paid_paise >= 0),
  status             invoice_status not null default 'issued',
  payment_link_id    text,
  payment_link_url   text,
  last_reminded_at   timestamptz,
  created_at         timestamptz not null default now(),
  unique (academy_id, number),
  constraint invoices_total_adds_up check (total_paise = subtotal_paise + tax_paise)
);
create unique index invoices_one_per_period on invoices (enrollment_id, period_start)
  where enrollment_id is not null and status <> 'void';
create index on invoices (academy_id, status, due_date);
create index on invoices (student_id);

create table payments (
  id            uuid primary key default gen_random_uuid(),
  academy_id    uuid not null references academies(id) on delete cascade,
  invoice_id    uuid not null references invoices(id) on delete restrict,
  amount_paise  int not null check (amount_paise > 0),
  method        payment_method not null,
  provider_ref  text,             -- Razorpay payment id, UPI ref, etc.
  paid_at       timestamptz not null default now(),
  recorded_by   uuid references auth.users(id) on delete set null,
  notes         text,
  created_at    timestamptz not null default now()
);
-- Idempotency for webhook retries.
create unique index payments_provider_ref_unique on payments (method, provider_ref) where provider_ref is not null;
create index on payments (academy_id, paid_at);
create index on payments (invoice_id);

-- ───────────────────────── Messaging log ─────────────────────────
create table message_log (
  id                  uuid primary key default gen_random_uuid(),
  academy_id          uuid not null references academies(id) on delete cascade,
  channel             message_channel not null default 'whatsapp',
  to_phone            text not null,
  template            text not null,
  payload             jsonb not null default '{}',
  status              message_status not null default 'queued',
  provider_message_id text,
  error               text,
  student_id          uuid references students(id) on delete set null,
  invoice_id          uuid references invoices(id) on delete set null,
  created_at          timestamptz not null default now(),
  sent_at             timestamptz
);
create index on message_log (academy_id, created_at desc);
