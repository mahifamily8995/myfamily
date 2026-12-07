-- =============================================================================
-- VALVIYAZH · 002_functions_triggers.sql
-- Helper functions (permissions), triggers, calendar feed, reminder engine.
-- Run SECOND (after 001_schema.sql).
-- =============================================================================

-- ---------------------------------------------------------------------------
-- updated_at maintenance
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

do $$
declare t text;
begin
  for t in
    select c.table_name from information_schema.columns c
    join information_schema.tables tb
      on tb.table_schema = c.table_schema and tb.table_name = c.table_name and tb.table_type = 'BASE TABLE'
    where c.table_schema = 'public' and c.column_name = 'updated_at'
  loop
    execute format('drop trigger if exists trg_%1$s_updated_at on public.%1$I', t);
    execute format('create trigger trg_%1$s_updated_at before update on public.%1$I
                    for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Settings helpers
-- ---------------------------------------------------------------------------
create or replace function public.app_timezone()
returns text language sql stable security definer set search_path = '' as $$
  select coalesce((select value #>> '{}' from public.app_settings where key = 'timezone'), 'Asia/Singapore');
$$;

create or replace function public.setting_int(p_key text, p_default int)
returns int language sql stable security definer set search_path = '' as $$
  select coalesce((select (value #>> '{}')::int from public.app_settings where key = p_key), p_default);
$$;

-- ---------------------------------------------------------------------------
-- Permission helpers (used by RLS policies in 003_rls.sql)
-- SECURITY DEFINER so they can read profiles/module_permissions without
-- recursive RLS checks. search_path is pinned to '' for safety.
-- ---------------------------------------------------------------------------

-- Is the current user an active Admin?
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin' and is_active
  );
$$;

-- Is the current user an active (non-deactivated) member of the family?
create or replace function public.is_active_user()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and is_active);
$$;

-- Does a given user have view (or edit) access to a module?
--  * Admin: always yes.
--  * Viewer: never edit, regardless of the grid.
--  * Disabled modules are hidden from non-admins.
create or replace function public.user_has_module(p_user uuid, p_module text, p_edit boolean default false)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.id = p_user and p.is_active
      and (
        p.role = 'admin'
        or exists (
          select 1
          from public.module_permissions mp
          join public.modules m on m.key = mp.module_key
          where mp.user_id = p.id
            and mp.module_key = p_module
            and m.is_enabled
            and mp.can_view
            and (not p_edit or (mp.can_edit and p.role <> 'viewer'))
        )
      )
  );
$$;

create or replace function public.has_module(p_module text, p_edit boolean default false)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.user_has_module((select auth.uid()), p_module, p_edit);
$$;

-- Can the current user READ a record with these sharing attributes?
create or replace function public.can_read_record(
  p_module text, p_owner uuid, p_visibility public.visibility_type, p_shared uuid[])
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_admin()
      or (
        public.has_module(p_module, false)
        and (
          p_owner = (select auth.uid())
          or p_visibility = 'family'
          or (p_visibility = 'selected' and (select auth.uid()) = any (p_shared))
        )
      );
$$;

-- Can the current user WRITE (insert/update/delete) a record?
-- Only the owner (with edit access to the module) or an Admin.
create or replace function public.can_write_record(p_module text, p_owner uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_admin()
      or (p_owner = (select auth.uid()) and public.has_module(p_module, true));
$$;

-- Who should be notified about a record? (owner + people it is shared with,
-- limited to active users who can see the module)
create or replace function public.record_audience(
  p_module text, p_owner uuid, p_visibility public.visibility_type, p_shared uuid[])
returns table (user_id uuid) language sql stable security definer set search_path = '' as $$
  select p.id
  from public.profiles p
  where p.is_active
    and (p.id = p_owner
         or p_visibility = 'family'
         or (p_visibility = 'selected' and p.id = any (p_shared)))
    and public.user_has_module(p.id, p_module, false);
$$;

-- ---------------------------------------------------------------------------
-- New auth user → profile row
-- The very first user becomes Admin automatically. Later users get their role
-- from app_metadata.role (only settable server-side with the service key),
-- defaulting to 'member'. Never trust user_metadata for the role.
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_role public.app_role;
  v_rel  public.relationship_type;
begin
  if not exists (select 1 from public.profiles) then
    v_role := 'admin';
  else
    begin
      v_role := coalesce((new.raw_app_meta_data ->> 'role')::public.app_role, 'member');
    exception when others then
      v_role := 'member';
    end;
  end if;

  begin
    v_rel := coalesce(
      (new.raw_user_meta_data ->> 'relationship')::public.relationship_type,
      case when v_role = 'admin' then 'self'::public.relationship_type else 'other'::public.relationship_type end
    );
  exception when others then
    v_rel := 'other';
  end;

  insert into public.profiles (id, email, full_name, role, relationship)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), split_part(coalesce(new.email, ''), '@', 1)),
    v_role,
    v_rel
  )
  on conflict (id) do nothing;

  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keep profiles.email in sync when an auth email changes
create or replace function public.handle_user_email_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.email is distinct from old.email then
    update public.profiles set email = coalesce(new.email, '') where id = new.id;
  end if;
  return new;
end $$;

drop trigger if exists on_auth_user_email_changed on auth.users;
create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row execute function public.handle_user_email_change();

-- ---------------------------------------------------------------------------
-- Protect sensitive profile columns.
-- Non-admins may edit their own name/phone, but never role, active flag,
-- email or relationship. The last active Admin can never be demoted/disabled.
-- (SQL Editor / service-role calls have no auth.uid() and are allowed.)
-- ---------------------------------------------------------------------------
create or replace function public.protect_profile_columns()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.id := old.id;

  if (select auth.uid()) is not null and not public.is_admin() then
    new.role         := old.role;
    new.is_active    := old.is_active;
    new.email        := old.email;
    new.relationship := old.relationship;
  end if;

  if old.role = 'admin' and old.is_active
     and (new.role <> 'admin' or not new.is_active)
     and not exists (
       select 1 from public.profiles
       where role = 'admin' and is_active and id <> old.id
     )
  then
    raise exception 'VALVIYAZH needs at least one active Admin. Make someone else Admin first.';
  end if;

  return new;
end $$;

drop trigger if exists trg_profiles_protect on public.profiles;
create trigger trg_profiles_protect
  before update on public.profiles
  for each row execute function public.protect_profile_columns();

-- ---------------------------------------------------------------------------
-- Reminders: compute next_run_at
-- ---------------------------------------------------------------------------
create or replace function public.recurrence_step(p_recurrence text)
returns interval language sql immutable set search_path = '' as $$
  select case p_recurrence
    when 'daily'   then interval '1 day'
    when 'weekly'  then interval '7 days'
    when 'monthly' then interval '1 month'
    when 'yearly'  then interval '1 year'
    else null end;
$$;

-- First occurrence of (base + n * step) strictly after p_after (n >= 0).
-- Uses base + n*step (not repeated adds) so 31st-of-month does not drift.
create or replace function public.next_occurrence(p_base timestamptz, p_recurrence text, p_after timestamptz)
returns timestamptz language plpgsql stable set search_path = '' as $$
declare
  v_step interval := public.recurrence_step(p_recurrence);
  n int := 0;
begin
  if v_step is null then
    return p_base;
  end if;
  while p_base + v_step * n <= p_after loop
    n := n + 1;
    if n > 100000 then exit; end if;
  end loop;
  return p_base + v_step * n;
end $$;

create or replace function public.reminders_set_next_run()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT'
     or new.remind_at  is distinct from old.remind_at
     or new.recurrence is distinct from old.recurrence
     or (new.is_active and not old.is_active)
  then
    if new.recurrence = 'none' then
      new.next_run_at := new.remind_at;
    else
      -- Occurrences from the last 15 minutes still fire (the job runs every 15 minutes).
      new.next_run_at := public.next_occurrence(new.remind_at, new.recurrence, now() - interval '15 minutes');
    end if;
  end if;

  if not new.is_active then
    new.next_run_at := null;
  end if;
  return new;
end $$;

drop trigger if exists trg_reminders_next_run on public.reminders;
create trigger trg_reminders_next_run
  before insert or update on public.reminders
  for each row execute function public.reminders_set_next_run();

-- ---------------------------------------------------------------------------
-- Calendar feed: merges events, EMI due dates, class sessions, trips,
-- children's important dates and unpaid fees for a date range.
-- SECURITY INVOKER → every source table's RLS still applies, so each user
-- only sees what they are allowed to see.
-- Timed items are returned as local wall-clock time (app timezone) without
-- an offset; all-day items as YYYY-MM-DD (end is exclusive).
-- ---------------------------------------------------------------------------
create or replace function public.calendar_items(p_from date, p_to date)
returns table (
  id          text,
  title       text,
  start_value text,
  end_value   text,
  all_day     boolean,
  item_type   text,
  link        text
)
language sql stable security invoker set search_path = '' as $$
with
params as (
  select p_from as d_from,
         least(p_to, p_from + 100) as d_to,          -- safety cap on range size
         public.app_timezone() as tz
),
ev_once as (
  select
    'event:' || e.id::text as id,
    e.title,
    case when e.all_day then to_char((e.start_at at time zone pr.tz)::date, 'YYYY-MM-DD')
         else to_char(e.start_at at time zone pr.tz, 'YYYY-MM-DD"T"HH24:MI:SS') end as start_value,
    case when e.end_at is null then null
         when e.all_day then to_char((e.end_at at time zone pr.tz)::date + 1, 'YYYY-MM-DD')
         else to_char(e.end_at at time zone pr.tz, 'YYYY-MM-DD"T"HH24:MI:SS') end as end_value,
    e.all_day,
    e.event_type as item_type,
    '/calendar?event=' || e.id::text as link
  from public.events e, params pr
  where not e.repeat_yearly
    and (e.start_at at time zone pr.tz)::date <= pr.d_to
    and (coalesce(e.end_at, e.start_at) at time zone pr.tz)::date >= pr.d_from
),
ev_yearly as (
  select
    'event:' || e.id::text || ':' || y::text as id,
    e.title,
    case when e.all_day then to_char(occ.local_start::date, 'YYYY-MM-DD')
         else to_char(occ.local_start, 'YYYY-MM-DD"T"HH24:MI:SS') end,
    case when e.end_at is null then null
         when e.all_day then to_char((occ.local_end)::date + 1, 'YYYY-MM-DD')
         else to_char(occ.local_end, 'YYYY-MM-DD"T"HH24:MI:SS') end,
    e.all_day,
    e.event_type,
    '/calendar?event=' || e.id::text
  from public.events e
  cross join params pr
  cross join generate_series(extract(year from pr.d_from)::int, extract(year from pr.d_to)::int) as gy(y)
  cross join lateral (
    select
      (e.start_at at time zone pr.tz)
        + make_interval(years => y - extract(year from (e.start_at at time zone pr.tz))::int) as local_start,
      (coalesce(e.end_at, e.start_at) at time zone pr.tz)
        + make_interval(years => y - extract(year from (e.start_at at time zone pr.tz))::int) as local_end
  ) occ
  where e.repeat_yearly
    and y >= extract(year from (e.start_at at time zone pr.tz))::int
    and occ.local_start::date between pr.d_from and pr.d_to
),
emi_due as (
  select
    'emi:' || e.id::text || ':' || to_char(m, 'YYYY-MM') as id,
    'EMI: ' || e.name || ' (' || e.currency::text || ' ' || to_char(e.amount, 'FM999,999,999,990.00') || ')' as title,
    to_char(d.due, 'YYYY-MM-DD') as start_value,
    null::text as end_value,
    true as all_day,
    case when ep.id is not null then 'emi_paid' else 'emi' end as item_type,
    '/emi' as link
  from public.emis e
  cross join params pr
  cross join generate_series(date_trunc('month', pr.d_from::timestamp), date_trunc('month', pr.d_to::timestamp), interval '1 month') as gm(m)
  cross join lateral (
    select make_date(
      extract(year from m)::int,
      extract(month from m)::int,
      least(e.due_day::int, extract(day from (m + interval '1 month - 1 day'))::int)
    ) as due
  ) d
  left join public.emi_payments ep
    on ep.emi_id = e.id and ep.period_month = m::date and ep.status = 'paid'
  where e.status = 'active'
    and d.due between pr.d_from and pr.d_to
    and d.due >= e.start_date
    and (e.end_date is null or d.due <= e.end_date)
),
class_sessions as (
  select
    'activity:' || s.id::text || ':' || to_char(gd.d, 'YYYY-MM-DD') as id,
    a.name || coalesce(' · ' || c.full_name, '') as title,
    to_char(gd.d + s.start_time, 'YYYY-MM-DD"T"HH24:MI:SS') as start_value,
    to_char(gd.d + s.end_time,   'YYYY-MM-DD"T"HH24:MI:SS') as end_value,
    false as all_day,
    'activity' as item_type,
    '/activities' as link
  from public.activity_schedules s
  join public.activities a on a.id = s.activity_id
  left join public.children c on c.id = a.child_id
  cross join params pr
  cross join generate_series(pr.d_from::timestamp, pr.d_to::timestamp, interval '1 day') as gd(d)
  where a.is_active
    and extract(dow from gd.d)::int = s.weekday
    and (a.start_date is null or gd.d::date >= a.start_date)
    and (a.end_date   is null or gd.d::date <= a.end_date)
),
trip_days as (
  select
    'trip:' || t.id::text,
    'Trip: ' || t.title || ' (' || t.destination || ')',
    to_char(t.start_date, 'YYYY-MM-DD'),
    to_char(t.end_date + 1, 'YYYY-MM-DD'),
    true,
    'trip',
    '/trips/' || t.id::text
  from public.trips t, params pr
  where t.status <> 'cancelled'
    and t.start_date <= pr.d_to and t.end_date >= pr.d_from
),
child_events as (
  select
    'child_date:' || cd.id::text,
    c.full_name || ': ' || cd.title,
    to_char(cd.event_date, 'YYYY-MM-DD'),
    null::text,
    true,
    'child_date',
    '/children/' || c.id::text
  from public.child_dates cd
  join public.children c on c.id = cd.child_id
  cross join params pr
  where cd.event_date between pr.d_from and pr.d_to
),
fee_due as (
  select
    'fee:' || f.id::text,
    'Fee due: ' || c.full_name || ' · ' || f.title,
    to_char(f.due_date, 'YYYY-MM-DD'),
    null::text,
    true,
    'fee',
    '/children/' || c.id::text
  from public.child_fees f
  join public.children c on c.id = f.child_id
  cross join params pr
  where not f.is_paid and f.due_date between pr.d_from and pr.d_to
)
select * from ev_once
union all select * from ev_yearly
union all select * from emi_due
union all select * from class_sessions
union all select * from trip_days
union all select * from child_events
union all select * from fee_due
order by 3;
$$;

-- ---------------------------------------------------------------------------
-- Reminder engine (called by pg_cron every 15 minutes — see 006_cron.sql)
-- Creates in-app notifications and queues emails (email_status = 'pending').
-- dedupe_key guarantees each notification is created only once.
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- Email queue: the Edge Function claims a batch of pending emails atomically
-- (so overlapping runs never double-send). Service role only.
-- ---------------------------------------------------------------------------
create or replace function public.claim_pending_emails(p_limit int default 50)
returns table (
  id        uuid,
  user_id   uuid,
  title     text,
  body      text,
  link      text,
  email     text,
  full_name text,
  is_active boolean
)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
begin
  -- Recover rows stuck in 'sending' (e.g. function crashed) after 30 minutes
  update public.notifications
     set email_status = 'pending'
   where email_status = 'sending' and created_at < now() - interval '30 minutes'
     and email_sent_at is null;

  return query
  with picked as (
    select n.id from public.notifications n
    where n.email_status = 'pending'
    order by n.created_at
    limit p_limit
    for update skip locked
  ),
  upd as (
    update public.notifications n
       set email_status = 'sending'
      from picked
     where n.id = picked.id
    returning n.id, n.user_id, n.title, n.body, n.link
  )
  select upd.id, upd.user_id, upd.title, upd.body, upd.link, p.email, p.full_name, p.is_active
  from upd join public.profiles p on p.id = upd.user_id;
end $$;

-- ---------------------------------------------------------------------------
-- Function privileges
-- Internal/system functions must not be callable by app users.
-- ---------------------------------------------------------------------------
revoke execute on function public.user_has_module(uuid, text, boolean)  from public, anon, authenticated;
revoke execute on function public.record_audience(text, uuid, public.visibility_type, uuid[]) from public, anon, authenticated;
revoke execute on function public.process_due_reminders()               from public, anon, authenticated;
revoke execute on function public.claim_pending_emails(int)             from public, anon, authenticated;
revoke execute on function public.handle_new_user()                     from public, anon, authenticated;
revoke execute on function public.handle_user_email_change()            from public, anon, authenticated;

grant execute on function public.process_due_reminders() to service_role;
grant execute on function public.claim_pending_emails(int) to service_role;

grant execute on function public.is_admin()        to authenticated;
grant execute on function public.is_active_user()  to authenticated;
grant execute on function public.has_module(text, boolean) to authenticated;
grant execute on function public.can_read_record(text, uuid, public.visibility_type, uuid[]) to authenticated;
grant execute on function public.can_write_record(text, uuid) to authenticated;
grant execute on function public.calendar_items(date, date) to authenticated;
