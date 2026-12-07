-- =============================================================================
-- VALVIYAZH · 001_schema.sql
-- Types, tables, relationships and indexes.
-- Run FIRST in Supabase Dashboard → SQL Editor.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Enum types
-- ---------------------------------------------------------------------------
do $$ begin
  create type public.app_role as enum ('admin', 'member', 'viewer');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.relationship_type as enum
    ('self', 'husband', 'wife', 'son', 'daughter', 'father', 'mother', 'other');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.currency_code as enum ('SGD', 'INR');
exception when duplicate_object then null; end $$;

-- private  = only the owner (and Admin)
-- family   = everyone who has access to the module
-- selected = the owner + the users listed in shared_with
do $$ begin
  create type public.visibility_type as enum ('private', 'family', 'selected');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- Core: profiles, modules, permissions, settings
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  full_name     text not null default '',
  email         text not null,
  relationship  public.relationship_type not null default 'other',
  role          public.app_role not null default 'member',
  is_active     boolean not null default true,
  phone         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists profiles_role_idx on public.profiles (role);

create table if not exists public.modules (
  key           text primary key,
  name          text not null,
  description   text,
  icon          text not null default 'square',
  route         text not null,
  sort_order    int  not null default 0,
  is_enabled    boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table if not exists public.module_permissions (
  user_id       uuid not null references public.profiles (id) on delete cascade,
  module_key    text not null references public.modules (key) on delete cascade,
  can_view      boolean not null default false,
  can_edit      boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  primary key (user_id, module_key),
  constraint module_permissions_edit_implies_view check (not can_edit or can_view)
);
create index if not exists module_permissions_module_idx on public.module_permissions (module_key);

create table if not exists public.app_settings (
  key           text primary key,
  value         jsonb not null,
  description   text,
  updated_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Every "owned" record below carries the same sharing columns:
--   owner_id    → who created it (defaults to the logged-in user)
--   visibility  → private | family | selected
--   shared_with → user ids (used when visibility = 'selected')
-- owner_id uses ON DELETE RESTRICT on purpose: family data is never silently
-- deleted. Deactivate users instead of deleting them.
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- 1. Personal Finance
-- ---------------------------------------------------------------------------
create table if not exists public.fin_accounts (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null default auth.uid() references public.profiles (id),
  visibility    public.visibility_type not null default 'private',
  shared_with   uuid[] not null default '{}',
  name          text not null,
  account_type  text not null default 'bank'
                check (account_type in ('bank','savings','fixed_deposit','investment','retirement','cash','other')),
  institution   text,
  account_ref   text,               -- last 4 digits / nickname only, never full numbers
  currency      public.currency_code not null default 'SGD',
  balance       numeric(14,2) not null default 0,
  as_of_date    date not null default current_date,
  notes         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists fin_accounts_owner_idx on public.fin_accounts (owner_id);
create index if not exists fin_accounts_shared_idx on public.fin_accounts using gin (shared_with);

create table if not exists public.fin_income (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null default auth.uid() references public.profiles (id),
  visibility    public.visibility_type not null default 'private',
  shared_with   uuid[] not null default '{}',
  income_date   date not null default current_date,
  source        text not null,
  category      text not null default 'salary'
                check (category in ('salary','bonus','business','rental','interest','dividend','gift','other')),
  amount        numeric(14,2) not null check (amount > 0),
  currency      public.currency_code not null default 'SGD',
  received_by   uuid references public.profiles (id) on delete set null,
  notes         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists fin_income_owner_idx on public.fin_income (owner_id);
create index if not exists fin_income_date_idx on public.fin_income (income_date);
create index if not exists fin_income_shared_idx on public.fin_income using gin (shared_with);

-- ---------------------------------------------------------------------------
-- 2. Expense Tracking
-- ---------------------------------------------------------------------------
create table if not exists public.expense_categories (
  id            uuid primary key default gen_random_uuid(),
  name          text not null unique,
  icon          text not null default 'tag',
  color         text not null default '#2563eb',
  sort_order    int  not null default 0,
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table if not exists public.expenses (
  id             uuid primary key default gen_random_uuid(),
  owner_id       uuid not null default auth.uid() references public.profiles (id),
  visibility     public.visibility_type not null default 'family',
  shared_with    uuid[] not null default '{}',
  expense_date   date not null default current_date,
  amount         numeric(12,2) not null check (amount > 0),
  currency       public.currency_code not null default 'SGD',
  category_id    uuid references public.expense_categories (id) on delete set null,
  paid_by        uuid references public.profiles (id) on delete set null,
  payment_method text check (payment_method in ('cash','card','bank_transfer','upi','paynow','other')),
  description    text,
  notes          text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists expenses_owner_idx on public.expenses (owner_id);
create index if not exists expenses_date_idx on public.expenses (expense_date);
create index if not exists expenses_category_idx on public.expenses (category_id);
create index if not exists expenses_paid_by_idx on public.expenses (paid_by);
create index if not exists expenses_shared_idx on public.expenses using gin (shared_with);

-- ---------------------------------------------------------------------------
-- 3. Monthly EMI
-- ---------------------------------------------------------------------------
create table if not exists public.emis (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null default auth.uid() references public.profiles (id),
  visibility    public.visibility_type not null default 'private',
  shared_with   uuid[] not null default '{}',
  name          text not null,
  lender        text,
  amount        numeric(12,2) not null check (amount > 0),
  currency      public.currency_code not null default 'SGD',
  due_day       smallint not null check (due_day between 1 and 31),
  start_date    date not null,
  end_date      date,
  status        text not null default 'active' check (status in ('active','closed')),
  remind        boolean not null default true,   -- in-app + phone reminders on/off
  email_reminder boolean not null default true,
  notes         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint emis_dates_chk check (end_date is null or end_date >= start_date)
);
create index if not exists emis_owner_idx on public.emis (owner_id);
create index if not exists emis_status_idx on public.emis (status);
create index if not exists emis_shared_idx on public.emis using gin (shared_with);

create table if not exists public.emi_payments (
  id            uuid primary key default gen_random_uuid(),
  emi_id        uuid not null references public.emis (id) on delete cascade,
  period_month  date not null check (extract(day from period_month) = 1), -- first day of month
  status        text not null default 'paid' check (status in ('paid','unpaid')),
  paid_on       date,
  amount_paid   numeric(12,2),
  notes         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (emi_id, period_month)
);
create index if not exists emi_payments_period_idx on public.emi_payments (period_month);

-- ---------------------------------------------------------------------------
-- 5. Children (created before goals because goals can link to a child)
-- ---------------------------------------------------------------------------
create table if not exists public.children (
  id             uuid primary key default gen_random_uuid(),
  owner_id       uuid not null default auth.uid() references public.profiles (id),
  visibility     public.visibility_type not null default 'family',
  shared_with    uuid[] not null default '{}',
  full_name      text not null,
  date_of_birth  date,
  profile_id     uuid references public.profiles (id) on delete set null, -- if the child has a login
  school         text,
  grade          text,
  academic_year  text,
  notes          text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists children_owner_idx on public.children (owner_id);
create index if not exists children_shared_idx on public.children using gin (shared_with);

create table if not exists public.child_fees (
  id            uuid primary key default gen_random_uuid(),
  child_id      uuid not null references public.children (id) on delete cascade,
  title         text not null,
  amount        numeric(12,2) not null check (amount >= 0),
  currency      public.currency_code not null default 'SGD',
  due_date      date,
  is_paid       boolean not null default false,
  paid_on       date,
  notes         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists child_fees_child_idx on public.child_fees (child_id);
create index if not exists child_fees_due_idx on public.child_fees (due_date);

create table if not exists public.child_dates (
  id            uuid primary key default gen_random_uuid(),
  child_id      uuid not null references public.children (id) on delete cascade,
  title         text not null,
  event_date    date not null,
  email_reminder boolean not null default false,
  notes         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists child_dates_child_idx on public.child_dates (child_id);
create index if not exists child_dates_date_idx on public.child_dates (event_date);

create table if not exists public.child_documents (
  id            uuid primary key default gen_random_uuid(),
  child_id      uuid not null references public.children (id) on delete cascade,
  title         text not null,
  file_path     text,               -- path inside the 'child-docs' storage bucket
  file_name     text,
  mime_type     text,
  size_bytes    bigint,
  notes         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists child_documents_child_idx on public.child_documents (child_id);

-- ---------------------------------------------------------------------------
-- 4. Future Planning
-- ---------------------------------------------------------------------------
create table if not exists public.goals (
  id             uuid primary key default gen_random_uuid(),
  owner_id       uuid not null default auth.uid() references public.profiles (id),
  visibility     public.visibility_type not null default 'family',
  shared_with    uuid[] not null default '{}',
  name           text not null,
  goal_type      text not null default 'other'
                 check (goal_type in ('house','car','retirement','education','travel','emergency','wedding','other')),
  target_amount  numeric(14,2) not null check (target_amount > 0),
  currency       public.currency_code not null default 'SGD',
  target_date    date,
  starting_amount numeric(14,2) not null default 0,
  child_id       uuid references public.children (id) on delete set null,
  status         text not null default 'active' check (status in ('active','achieved','paused')),
  notes          text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists goals_owner_idx on public.goals (owner_id);
create index if not exists goals_child_idx on public.goals (child_id);
create index if not exists goals_shared_idx on public.goals using gin (shared_with);

create table if not exists public.goal_contributions (
  id                uuid primary key default gen_random_uuid(),
  goal_id           uuid not null references public.goals (id) on delete cascade,
  contribution_date date not null default current_date,
  amount            numeric(14,2) not null,   -- negative = withdrawal
  notes             text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index if not exists goal_contributions_goal_idx on public.goal_contributions (goal_id);

-- ---------------------------------------------------------------------------
-- 6. Classes & Activities
-- ---------------------------------------------------------------------------
create table if not exists public.activities (
  id             uuid primary key default gen_random_uuid(),
  owner_id       uuid not null default auth.uid() references public.profiles (id),
  visibility     public.visibility_type not null default 'family',
  shared_with    uuid[] not null default '{}',
  child_id       uuid references public.children (id) on delete cascade,
  name           text not null,
  activity_type  text not null default 'other'
                 check (activity_type in ('tuition','sports','music','art','dance','language','swimming','other')),
  teacher_name   text,
  contact_phone  text,
  contact_email  text,
  location       text,
  fee_amount     numeric(12,2),
  currency       public.currency_code not null default 'SGD',
  fee_frequency  text check (fee_frequency in ('per_session','weekly','monthly','termly','yearly','one_time')),
  start_date     date,
  end_date       date,
  is_active      boolean not null default true,
  notes          text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists activities_owner_idx on public.activities (owner_id);
create index if not exists activities_child_idx on public.activities (child_id);
create index if not exists activities_shared_idx on public.activities using gin (shared_with);

create table if not exists public.activity_schedules (
  id            uuid primary key default gen_random_uuid(),
  activity_id   uuid not null references public.activities (id) on delete cascade,
  weekday       smallint not null check (weekday between 0 and 6),  -- 0 = Sunday
  start_time    time not null,
  end_time      time not null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint activity_schedules_time_chk check (end_time > start_time)
);
create index if not exists activity_schedules_activity_idx on public.activity_schedules (activity_id);

-- ---------------------------------------------------------------------------
-- 7. Family Calendar (own events; other sources are merged by calendar_items())
-- ---------------------------------------------------------------------------
create table if not exists public.events (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null default auth.uid() references public.profiles (id),
  visibility    public.visibility_type not null default 'family',
  shared_with   uuid[] not null default '{}',
  title         text not null,
  description   text,
  event_type    text not null default 'event'
                check (event_type in ('event','birthday','anniversary','appointment','holiday','other')),
  start_at      timestamptz not null,
  end_at        timestamptz,
  all_day       boolean not null default false,
  location      text,
  repeat_yearly boolean not null default false,
  email_reminder boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint events_time_chk check (end_at is null or end_at >= start_at)
);
create index if not exists events_owner_idx on public.events (owner_id);
create index if not exists events_start_idx on public.events (start_at);
create index if not exists events_shared_idx on public.events using gin (shared_with);

-- ---------------------------------------------------------------------------
-- 8. Tour Planning
-- ---------------------------------------------------------------------------
create table if not exists public.trips (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null default auth.uid() references public.profiles (id),
  visibility    public.visibility_type not null default 'family',
  shared_with   uuid[] not null default '{}',
  title         text not null,
  destination   text not null,
  start_date    date not null,
  end_date      date not null,
  budget        numeric(14,2) not null default 0,
  currency      public.currency_code not null default 'SGD',
  status        text not null default 'planning'
                check (status in ('planning','booked','ongoing','completed','cancelled')),
  notes         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint trips_dates_chk check (end_date >= start_date)
);
create index if not exists trips_owner_idx on public.trips (owner_id);
create index if not exists trips_start_idx on public.trips (start_date);
create index if not exists trips_shared_idx on public.trips using gin (shared_with);

create table if not exists public.trip_expenses (
  id            uuid primary key default gen_random_uuid(),
  trip_id       uuid not null references public.trips (id) on delete cascade,
  expense_date  date not null default current_date,
  category      text not null default 'other'
                check (category in ('transport','stay','food','activities','shopping','visa','insurance','other')),
  description   text,
  amount        numeric(12,2) not null check (amount > 0),
  currency      public.currency_code not null default 'SGD',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists trip_expenses_trip_idx on public.trip_expenses (trip_id);

create table if not exists public.itinerary_items (
  id            uuid primary key default gen_random_uuid(),
  trip_id       uuid not null references public.trips (id) on delete cascade,
  item_date     date not null,
  start_time    time,
  title         text not null,
  location      text,
  notes         text,
  sort_order    int not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists itinerary_items_trip_idx on public.itinerary_items (trip_id, item_date);

create table if not exists public.packing_items (
  id            uuid primary key default gen_random_uuid(),
  trip_id       uuid not null references public.trips (id) on delete cascade,
  item          text not null,
  category      text,
  quantity      int not null default 1 check (quantity > 0),
  assigned_to   uuid references public.profiles (id) on delete set null,
  is_packed     boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists packing_items_trip_idx on public.packing_items (trip_id);

-- ---------------------------------------------------------------------------
-- 9. Reminders & Notifications
-- ---------------------------------------------------------------------------
create table if not exists public.reminders (
  id             uuid primary key default gen_random_uuid(),
  owner_id       uuid not null default auth.uid() references public.profiles (id),
  title          text not null,
  notes          text,
  recipient_ids  uuid[] not null default '{}',
  remind_at      timestamptz not null,
  recurrence     text not null default 'none'
                 check (recurrence in ('none','daily','weekly','monthly','yearly')),
  send_email     boolean not null default true,
  next_run_at    timestamptz,
  last_run_at    timestamptz,
  is_active      boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint reminders_recipients_chk check (cardinality(recipient_ids) > 0)
);
create index if not exists reminders_owner_idx on public.reminders (owner_id);
create index if not exists reminders_next_run_idx on public.reminders (next_run_at) where is_active;
create index if not exists reminders_recipients_idx on public.reminders using gin (recipient_ids);

create table if not exists public.notifications (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.profiles (id) on delete cascade,
  title          text not null,
  body           text,
  link           text,
  source_type    text,      -- reminder | emi | event | child_date | system
  source_id      uuid,
  dedupe_key     text unique, -- prevents duplicate notifications / emails
  is_read        boolean not null default false,
  email_status   text not null default 'none'
                 check (email_status in ('none','pending','sending','sent','failed','skipped')),
  email_sent_at  timestamptz,
  email_error    text,
  created_at     timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications (user_id, is_read, created_at desc);
create index if not exists notifications_email_idx on public.notifications (email_status) where email_status = 'pending';
