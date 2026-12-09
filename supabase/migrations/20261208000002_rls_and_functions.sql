-- MusicAcademy Cloud — Row-Level Security, business rules and RPCs.

-- ───────────────────────── Auth helpers ─────────────────────────
create or replace function app_has_role(p_academy uuid, p_roles member_role[])
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from academy_members
    where academy_id = p_academy and user_id = auth.uid() and role = any (p_roles)
  );
$$;

create or replace function app_is_member(p_academy uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select app_has_role(p_academy, array['owner','admin','teacher']::member_role[]);
$$;

create or replace function app_is_staff(p_academy uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select app_has_role(p_academy, array['owner','admin']::member_role[]);
$$;

-- True when the current user is the teacher assigned to the session.
create or replace function app_teaches_session(p_session uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from class_sessions s join teachers t on t.id = s.teacher_id
    where s.id = p_session and t.user_id = auth.uid()
  );
$$;

-- Guards against cross-tenant references: a referenced row must belong to the same academy.
create or replace function app_same_academy(p_table regclass, p_id uuid, p_academy uuid)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare ok boolean;
begin
  if p_id is null then return true; end if;
  execute format('select academy_id = $2 from %s where id = $1', p_table) into ok using p_id, p_academy;
  return coalesce(ok, false);
end;
$$;

-- ───────────────────────── Enable RLS ─────────────────────────
alter table academies       enable row level security;
alter table academy_members enable row level security;
alter table teachers        enable row level security;
alter table guardians       enable row level security;
alter table students        enable row level security;
alter table courses         enable row level security;
alter table fee_plans       enable row level security;
alter table batches         enable row level security;
alter table batch_slots     enable row level security;
alter table enrollments     enable row level security;
alter table class_sessions  enable row level security;
alter table attendance      enable row level security;
alter table makeup_credits  enable row level security;
alter table invoices        enable row level security;
alter table payments        enable row level security;
alter table message_log     enable row level security;

-- academies: members read; owner/admin update; creation only via create_academy().
create policy academies_select on academies for select using (app_is_member(id));
create policy academies_update on academies for update using (app_is_staff(id)) with check (app_is_staff(id));

-- academy_members: members see the roster; only owners manage it.
create policy members_select on academy_members for select using (app_is_member(academy_id));
create policy members_write on academy_members for all
  using (app_has_role(academy_id, array['owner']::member_role[]))
  with check (app_has_role(academy_id, array['owner']::member_role[]));

-- Operational tables: all members read, owner/admin write.
create policy teachers_select on teachers for select using (app_is_member(academy_id));
create policy teachers_write  on teachers for all using (app_is_staff(academy_id)) with check (app_is_staff(academy_id));

create policy guardians_select on guardians for select using (app_is_member(academy_id));
create policy guardians_write  on guardians for all using (app_is_staff(academy_id)) with check (app_is_staff(academy_id));

create policy students_select on students for select using (app_is_member(academy_id));
create policy students_write  on students for all using (app_is_staff(academy_id))
  with check (app_is_staff(academy_id) and app_same_academy('guardians', guardian_id, academy_id));

create policy courses_select on courses for select using (app_is_member(academy_id));
create policy courses_write  on courses for all using (app_is_staff(academy_id)) with check (app_is_staff(academy_id));

create policy batches_select on batches for select using (app_is_member(academy_id));
create policy batches_write  on batches for all using (app_is_staff(academy_id))
  with check (app_is_staff(academy_id)
    and app_same_academy('courses', course_id, academy_id)
    and app_same_academy('teachers', teacher_id, academy_id));

create policy slots_select on batch_slots for select using (app_is_member(academy_id));
create policy slots_write  on batch_slots for all using (app_is_staff(academy_id))
  with check (app_is_staff(academy_id) and app_same_academy('batches', batch_id, academy_id));

create policy enrollments_select on enrollments for select using (app_is_member(academy_id));
create policy enrollments_write  on enrollments for all using (app_is_staff(academy_id))
  with check (app_is_staff(academy_id)
    and app_same_academy('students', student_id, academy_id)
    and app_same_academy('batches', batch_id, academy_id)
    and app_same_academy('fee_plans', fee_plan_id, academy_id));

-- Sessions: staff manage; the assigned teacher may update (complete/cancel, notes).
create policy sessions_select on class_sessions for select using (app_is_member(academy_id));
create policy sessions_staff  on class_sessions for all using (app_is_staff(academy_id))
  with check (app_is_staff(academy_id)
    and app_same_academy('batches', batch_id, academy_id)
    and app_same_academy('teachers', teacher_id, academy_id));
create policy sessions_teacher_update on class_sessions for update
  using (app_teaches_session(id)) with check (app_teaches_session(id));

-- Attendance: staff, or the teacher of that session.
create policy attendance_select on attendance for select using (app_is_member(academy_id));
create policy attendance_write on attendance for all
  using (app_is_staff(academy_id) or app_teaches_session(session_id))
  with check ((app_is_staff(academy_id) or app_teaches_session(session_id))
    and app_same_academy('class_sessions', session_id, academy_id)
    and app_same_academy('students', student_id, academy_id)
    and app_same_academy('makeup_credits', makeup_credit_id, academy_id));

create policy credits_select on makeup_credits for select using (app_is_member(academy_id));
create policy credits_write  on makeup_credits for all using (app_is_staff(academy_id))
  with check (app_is_staff(academy_id) and app_same_academy('students', student_id, academy_id));

-- Money and messaging: owner/admin only (teachers never see fees).
create policy fee_plans_select on fee_plans for select using (app_is_member(academy_id));
create policy fee_plans_write  on fee_plans for all using (app_is_staff(academy_id)) with check (app_is_staff(academy_id));

create policy invoices_all on invoices for all using (app_is_staff(academy_id))
  with check (app_is_staff(academy_id)
    and app_same_academy('students', student_id, academy_id)
    and app_same_academy('enrollments', enrollment_id, academy_id));

create policy payments_all on payments for all using (app_is_staff(academy_id))
  with check (app_is_staff(academy_id) and app_same_academy('invoices', invoice_id, academy_id));

create policy message_log_select on message_log for select using (app_is_staff(academy_id));
create policy message_log_insert on message_log for insert with check (app_is_staff(academy_id)
  and app_same_academy('students', student_id, academy_id)
  and app_same_academy('invoices', invoice_id, academy_id));

-- ───────────────────────── Onboarding ─────────────────────────
create or replace function create_academy(p_name text, p_city text default null, p_phone text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  insert into academies (name, city, phone, created_by)
    values (trim(p_name), nullif(trim(p_city), ''), nullif(trim(p_phone), ''), auth.uid())
    returning id into v_id;
  insert into academy_members (academy_id, user_id, role) values (v_id, auth.uid(), 'owner');
  return v_id;
end;
$$;

-- ───────────────────────── Sessions ─────────────────────────
-- Materialise class_sessions from weekly batch_slots for a date range. Idempotent.
create or replace function generate_sessions(p_academy uuid, p_from date, p_to date)
returns int language plpgsql security definer set search_path = public as $$
declare v_count int;
begin
  if not (app_is_staff(p_academy) or auth.role() = 'service_role') then
    raise exception 'forbidden';
  end if;
  if p_to < p_from or p_to - p_from > 92 then
    raise exception 'date range must be 0–92 days';
  end if;

  insert into class_sessions (academy_id, batch_id, teacher_id, slot_id, starts_at, ends_at)
  select b.academy_id, b.id, b.teacher_id, s.id,
         (d + s.start_time) at time zone a.timezone,
         (d + s.start_time + make_interval(mins => s.duration_min)) at time zone a.timezone
  from batch_slots s
  join batches b   on b.id = s.batch_id and b.active
  join academies a on a.id = b.academy_id
  cross join generate_series(p_from, p_to, interval '1 day') as g(day)
  cross join lateral (select g.day::date as d) dd
  where b.academy_id = p_academy
    and extract(dow from dd.d) = s.weekday
  on conflict (batch_id, starts_at) do nothing;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- ───────────────────────── Makeup credits ─────────────────────────
-- An excused absence (informed in advance) earns a makeup credit; attending a
-- session with a credit consumes it. Changing the mark reverses the effect.
create or replace function attendance_makeup_rules()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_days int;
begin
  -- Undo effects of the previous row state.
  if tg_op in ('UPDATE', 'DELETE') then
    if old.status = 'excused' and old.makeup_credit_id is null then
      delete from makeup_credits
       where student_id = old.student_id and source_session_id = old.session_id and status = 'available';
    end if;
    if old.makeup_credit_id is not null and old.status in ('present', 'late') then
      update makeup_credits set status = 'available', used_session_id = null
       where id = old.makeup_credit_id;
    end if;
  end if;

  if tg_op = 'DELETE' then return old; end if;

  if new.status = 'excused' and new.makeup_credit_id is null then
    select makeup_credit_validity_days into v_days from academies where id = new.academy_id;
    insert into makeup_credits (academy_id, student_id, source_session_id, reason, expires_on)
      values (new.academy_id, new.student_id, new.session_id, 'Excused absence', current_date + v_days)
      on conflict (student_id, source_session_id) do update set status = 'available', used_session_id = null;
  end if;

  if new.makeup_credit_id is not null and new.status in ('present', 'late') then
    update makeup_credits set status = 'used', used_session_id = new.session_id
     where id = new.makeup_credit_id and student_id = new.student_id;
  end if;

  return new;
end;
$$;

create trigger attendance_makeup_rules
  after insert or update or delete on attendance
  for each row execute function attendance_makeup_rules();

create or replace function expire_makeup_credits()
returns int language sql security definer set search_path = public as $$
  with x as (
    update makeup_credits set status = 'expired'
     where status = 'available' and expires_on < current_date
    returning 1)
  select count(*)::int from x;
$$;
revoke execute on function expire_makeup_credits() from public, anon, authenticated;

-- ───────────────────────── Invoicing ─────────────────────────
create or replace function next_invoice_number(p_academy uuid)
returns text language plpgsql security definer set search_path = public as $$
declare v_seq int; v_prefix text;
begin
  update academies set next_invoice_seq = next_invoice_seq + 1
   where id = p_academy
   returning next_invoice_seq - 1, invoice_prefix into v_seq, v_prefix;
  if v_seq is null then raise exception 'academy not found'; end if;
  return v_prefix || '-' || lpad(v_seq::text, 5, '0');
end;
$$;
revoke execute on function next_invoice_number(uuid) from public, anon, authenticated;

-- Create invoices for every active monthly/quarterly enrollment for the month
-- containing p_month. Skips enrollments already invoiced for that period.
create or replace function generate_invoices(p_academy uuid, p_month date)
returns int language plpgsql security definer set search_path = public as $$
declare
  v_start date := date_trunc('month', p_month)::date;
  v_end   date;
  v_due   date;
  v_count int := 0;
  v_tax   int;
  r record;
begin
  if not (app_is_staff(p_academy) or auth.role() = 'service_role') then
    raise exception 'forbidden';
  end if;
  -- Serialise per academy so invoice numbers stay gap-free and duplicates impossible.
  perform pg_advisory_xact_lock(hashtext('invoices:' || p_academy::text));

  select make_date(extract(year from v_start)::int, extract(month from v_start)::int, invoice_due_day)
    into v_due from academies where id = p_academy;

  for r in
    select e.id as enrollment_id, e.student_id, e.start_date, fp.amount_paise, fp.gst_rate,
           fp.billing_cycle, fp.name as plan_name, c.name as course_name
      from enrollments e
      join students st  on st.id = e.student_id and st.status = 'active'
      join fee_plans fp on fp.id = e.fee_plan_id and fp.billing_cycle in ('monthly', 'quarterly')
      join batches b    on b.id = e.batch_id
      join courses c    on c.id = b.course_id
     where e.academy_id = p_academy
       and e.status = 'active'
       and e.start_date <= (v_start + interval '1 month - 1 day')::date
       and (e.end_date is null or e.end_date >= v_start)
       and (fp.billing_cycle = 'monthly'
            or ((extract(year from v_start) * 12 + extract(month from v_start))
              - (extract(year from e.start_date) * 12 + extract(month from e.start_date)))::int % 3 = 0)
       and not exists (
         select 1 from invoices i
          where i.enrollment_id = e.id and i.period_start = v_start and i.status <> 'void')
  loop
    v_tax := round(r.amount_paise * r.gst_rate / 100)::int;
    v_end := case when r.billing_cycle = 'quarterly'
                  then (v_start + interval '3 months - 1 day')::date
                  else (v_start + interval '1 month - 1 day')::date end;
    insert into invoices (academy_id, student_id, enrollment_id, number, description,
                          period_start, period_end, due_date, subtotal_paise, tax_paise, total_paise)
    values (p_academy, r.student_id, r.enrollment_id, next_invoice_number(p_academy),
            r.course_name || ' — ' || r.plan_name || ' (' || to_char(v_start, 'Mon YYYY') || ')',
            v_start, v_end, greatest(v_due, current_date),
            r.amount_paise, v_tax, r.amount_paise + v_tax);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

-- Ad-hoc invoice (admission fee, exam fee, books...) with a proper number.
create or replace function create_invoice(
  p_academy uuid, p_student uuid, p_description text, p_amount_paise int,
  p_due_date date, p_gst_rate numeric default 0)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_id  uuid;
  v_tax int := round(p_amount_paise * coalesce(p_gst_rate, 0) / 100)::int;
begin
  if not app_is_staff(p_academy) then raise exception 'forbidden'; end if;
  if not app_same_academy('students', p_student, p_academy) then raise exception 'student not found'; end if;
  if p_amount_paise <= 0 then raise exception 'amount must be positive'; end if;
  perform pg_advisory_xact_lock(hashtext('invoices:' || p_academy::text));
  insert into invoices (academy_id, student_id, number, description, due_date, subtotal_paise, tax_paise, total_paise)
  values (p_academy, p_student, next_invoice_number(p_academy), trim(p_description), p_due_date,
          p_amount_paise, v_tax, p_amount_paise + v_tax)
  returning id into v_id;
  return v_id;
end;
$$;

-- Keep invoices.paid_paise / status in sync with payments.
create or replace function sync_invoice_payment_status()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_invoice uuid := coalesce(new.invoice_id, old.invoice_id);
begin
  update invoices i
     set paid_paise = p.total,
         status = case
           when i.status = 'void' then 'void'::invoice_status
           when p.total >= i.total_paise then 'paid'::invoice_status
           when p.total > 0 then 'partially_paid'::invoice_status
           else 'issued'::invoice_status end
    from (select coalesce(sum(amount_paise), 0)::int as total from payments where invoice_id = v_invoice) p
   where i.id = v_invoice;
  return null;
end;
$$;

create trigger payments_sync_invoice
  after insert or update or delete on payments
  for each row execute function sync_invoice_payment_status();

-- ───────────────────────── Dashboard ─────────────────────────
create or replace function dashboard_stats(p_academy uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_tz text;
  v_today date;
  v_staff boolean := app_is_staff(p_academy);
  v jsonb;
begin
  if not app_is_member(p_academy) then raise exception 'forbidden'; end if;
  select timezone into v_tz from academies where id = p_academy;
  v_today := (now() at time zone v_tz)::date;

  select jsonb_build_object(
    'active_students', (select count(*) from students where academy_id = p_academy and status = 'active'),
    'sessions_today', (select count(*) from class_sessions
                        where academy_id = p_academy and status <> 'cancelled'
                          and (starts_at at time zone v_tz)::date = v_today),
    -- Excused absences are made up later, so they don't count against the rate.
    'attendance_rate_30d', (select round(100.0 * count(*) filter (where status in ('present','late'))
                                          / nullif(count(*) filter (where status <> 'excused'), 0), 1)
                              from attendance a
                             where a.academy_id = p_academy and a.marked_at > now() - interval '30 days'),
    'makeup_credits_available', (select count(*) from makeup_credits
                                  where academy_id = p_academy and status = 'available'
                                    and expires_on >= v_today),
    'outstanding_paise', case when v_staff then (select coalesce(sum(total_paise - paid_paise), 0) from invoices
                            where academy_id = p_academy and status in ('issued','partially_paid')) end,
    'overdue_paise', case when v_staff then (select coalesce(sum(total_paise - paid_paise), 0) from invoices
                        where academy_id = p_academy and status in ('issued','partially_paid')
                          and due_date < v_today) end,
    'overdue_count', case when v_staff then (select count(*) from invoices
                        where academy_id = p_academy and status in ('issued','partially_paid')
                          and due_date < v_today) end,
    'collected_this_month_paise', case when v_staff then (select coalesce(sum(amount_paise), 0) from payments
                                     where academy_id = p_academy
                                       and paid_at >= date_trunc('month', now() at time zone v_tz) at time zone v_tz) end
  ) into v;
  return v;
end;
$$;
