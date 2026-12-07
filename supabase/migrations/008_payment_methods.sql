-- =============================================================================
-- VALVIYAZH · 008_payment_methods.sql  (update for existing databases)
-- 1. "Credit card" / "Debit card" payment methods + "Cosmetic" category
-- 2. EMI & Reminders merged: per-EMI "remind me" switch, reminders use the
--    EMI module's access, Expense Tracking listed first
-- Safe to run more than once.
-- =============================================================================

-- 1. Payment methods ----------------------------------------------------------
alter table public.expenses drop constraint if exists expenses_payment_method_check;
alter table public.expenses
  add constraint expenses_payment_method_check
  check (payment_method in ('credit_card','debit_card','card','cash','bank_transfer','upi','paynow','other'));

insert into public.expense_categories (name, icon, color, sort_order)
values ('Cosmetic', 'sparkles', '#e11d74', 185)
on conflict (name) do nothing;

-- Optional: if all your earlier "Card" expenses were credit card payments,
-- remove the two dashes on the next line and run it once.
-- update public.expenses set payment_method = 'credit_card' where payment_method = 'card';

-- 2. EMI & Reminders ------------------------------------------------------------
alter table public.emis add column if not exists remind boolean not null default true;

update public.modules set sort_order = 10 where key = 'expenses';
update public.modules set sort_order = 20 where key = 'finance';
update public.modules
   set name = 'EMI & Reminders', description = 'Loans, EMIs, due dates and task reminders'
 where key = 'emi';

-- Task reminders now follow access to "EMI & Reminders"
drop policy if exists reminders_select on public.reminders;
create policy reminders_select on public.reminders
  for select to authenticated
  using (
    public.is_admin()
    or (public.has_module('emi')
        and (owner_id = (select auth.uid()) or (select auth.uid()) = any (recipient_ids)))
  );

drop policy if exists reminders_insert on public.reminders;
create policy reminders_insert on public.reminders
  for insert to authenticated
  with check (public.can_write_record('emi', owner_id));

drop policy if exists reminders_update on public.reminders;
create policy reminders_update on public.reminders
  for update to authenticated
  using (public.can_write_record('emi', owner_id))
  with check (public.can_write_record('emi', owner_id));

drop policy if exists reminders_delete on public.reminders;
create policy reminders_delete on public.reminders
  for delete to authenticated
  using (public.can_write_record('emi', owner_id));

-- Reminder engine: skip EMIs whose reminders are switched off
create or replace function public.process_due_reminders()
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_tz         text := public.app_timezone();
  v_now        timestamptz := now();
  v_today      date := (now() at time zone public.app_timezone())::date;
  v_hour       int  := extract(hour from (now() at time zone public.app_timezone()))::int;
  v_send_hour  int  := public.setting_int('reminder_hour_local', 8);
  v_emi_days   int  := public.setting_int('emi_reminder_days_before', 3);
  v_event_days int  := public.setting_int('event_reminder_days_before', 1);
  v_target     date;
  v_count      int := 0;
  v_rows       int;
  r            record;
begin
  -- 1. Custom reminders (exact time)
  for r in
    select * from public.reminders
    where is_active and next_run_at is not null and next_run_at <= v_now
    for update skip locked
  loop
    insert into public.notifications (user_id, title, body, link, source_type, source_id, dedupe_key, email_status)
    select p.id, r.title, r.notes, '/emi#reminders', 'reminder', r.id,
           'reminder:' || r.id::text || ':' || extract(epoch from r.next_run_at)::bigint::text || ':' || p.id::text,
           case when r.send_email then 'pending' else 'none' end
    from public.profiles p
    where p.id = any (r.recipient_ids) and p.is_active
    on conflict (dedupe_key) do nothing;
    get diagnostics v_rows = row_count;
    v_count := v_count + v_rows;

    if r.recurrence = 'none' then
      update public.reminders
         set is_active = false, last_run_at = r.next_run_at
       where id = r.id;
    else
      update public.reminders
         set last_run_at = r.next_run_at,
             next_run_at = public.next_occurrence(r.remind_at, r.recurrence, v_now)
       where id = r.id;
    end if;
  end loop;

  -- Date-based reminders are sent once a day, after the configured local hour.
  if v_hour < v_send_hour then
    return v_count;
  end if;

  -- 2. EMI due dates (N days before, and on the due day) — skipped if paid
  for r in
    select e.*, d.due_date, d.period
    from public.emis e
    cross join lateral (
      select m.period,
             make_date(extract(year from m.period)::int, extract(month from m.period)::int,
                       least(e.due_day::int, extract(day from (m.period + interval '1 month - 1 day'))::int)) as due_date
      from (values (date_trunc('month', v_today::timestamp)::date),
                   ((date_trunc('month', v_today::timestamp) + interval '1 month')::date)) as m(period)
    ) d
    where e.status = 'active' and e.remind
      and d.due_date >= e.start_date
      and (e.end_date is null or d.due_date <= e.end_date)
      and d.due_date in (v_today, v_today + v_emi_days)
      and not exists (
        select 1 from public.emi_payments p
        where p.emi_id = e.id and p.period_month = d.period and p.status = 'paid'
      )
  loop
    insert into public.notifications (user_id, title, body, link, source_type, source_id, dedupe_key, email_status)
    select a.user_id,
           case when r.due_date = v_today then 'EMI due today: ' else 'EMI due in ' || v_emi_days || ' days: ' end || r.name,
           r.currency::text || ' ' || to_char(r.amount, 'FM999,999,999,990.00') || ' due on '
             || to_char(r.due_date, 'DD/MM/YYYY') || coalesce(' · ' || r.lender, ''),
           '/emi', 'emi', r.id,
           'emi:' || r.id::text || ':' || r.due_date::text || ':'
             || case when r.due_date = v_today then 'due' else 'before' end || ':' || a.user_id::text,
           case when r.email_reminder then 'pending' else 'none' end
    from public.record_audience('emi', r.owner_id, r.visibility, r.shared_with) a
    on conflict (dedupe_key) do nothing;
    get diagnostics v_rows = row_count;
    v_count := v_count + v_rows;
  end loop;

  -- 3. Calendar events (incl. yearly birthdays/anniversaries), N days before
  v_target := v_today + v_event_days;
  for r in
    select e.*,
           (e.start_at at time zone v_tz)::date as local_date
    from public.events e
    where (not e.repeat_yearly and (e.start_at at time zone v_tz)::date = v_target)
       or (e.repeat_yearly
           and (e.start_at at time zone v_tz)::date <= v_target
           and ((e.start_at at time zone v_tz)::date
                 + make_interval(years => extract(year from v_target)::int
                                          - extract(year from (e.start_at at time zone v_tz))::int))::date = v_target)
  loop
    insert into public.notifications (user_id, title, body, link, source_type, source_id, dedupe_key, email_status)
    select a.user_id,
           case when v_event_days = 0 then 'Today: ' when v_event_days = 1 then 'Tomorrow: '
                else 'In ' || v_event_days || ' days: ' end
             || case r.event_type when 'birthday' then '🎂 ' when 'anniversary' then '💐 ' else '' end || r.title,
           to_char(v_target, 'DD/MM/YYYY')
             || case when r.all_day then '' else ' at ' || to_char(r.start_at at time zone v_tz, 'HH24:MI') end
             || coalesce(' · ' || r.location, ''),
           '/calendar', 'event', r.id,
           'event:' || r.id::text || ':' || v_target::text || ':' || a.user_id::text,
           case when r.email_reminder then 'pending' else 'none' end
    from public.record_audience('calendar', r.owner_id, r.visibility, r.shared_with) a
    on conflict (dedupe_key) do nothing;
    get diagnostics v_rows = row_count;
    v_count := v_count + v_rows;
  end loop;

  -- 4. Children's important dates, N days before
  for r in
    select cd.*, c.full_name as child_name, c.owner_id, c.visibility, c.shared_with
    from public.child_dates cd
    join public.children c on c.id = cd.child_id
    where cd.event_date = v_target
  loop
    insert into public.notifications (user_id, title, body, link, source_type, source_id, dedupe_key, email_status)
    select a.user_id,
           r.child_name || ': ' || r.title,
           'On ' || to_char(r.event_date, 'DD/MM/YYYY'),
           '/children/' || r.child_id::text, 'child_date', r.id,
           'child_date:' || r.id::text || ':' || r.event_date::text || ':' || a.user_id::text,
           case when r.email_reminder then 'pending' else 'none' end
    from public.record_audience('children', r.owner_id, r.visibility, r.shared_with) a
    on conflict (dedupe_key) do nothing;
    get diagnostics v_rows = row_count;
    v_count := v_count + v_rows;
  end loop;

  return v_count;
end $$;

revoke execute on function public.process_due_reminders() from public, anon, authenticated;
grant execute on function public.process_due_reminders() to service_role;
