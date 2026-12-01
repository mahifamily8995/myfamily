-- =============================================================================
-- VALVIYAZH · 003_rls.sql
-- Row Level Security. Run THIRD (after 002_functions_triggers.sql).
--
-- Rules (enforced by the database, not just the UI):
--   * Admin can read and write everything.
--   * Others need module access (module_permissions) AND the record must be
--     theirs, or shared with them (visibility = family / selected).
--   * Only the record owner (with Edit access) or Admin can change/delete it.
--   * Viewers never write (has_module(..., true) is always false for them).
--   * Deactivated users fail every check.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Table privileges
-- Newer Supabase projects no longer grant the API roles access to new tables
-- automatically. Logged-in users (authenticated) and the server (service_role)
-- get table access here; the RLS policies below still decide WHICH rows each
-- person can see or change. The anon role (not logged in) gets nothing.
-- ---------------------------------------------------------------------------
grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Core tables
-- ---------------------------------------------------------------------------
alter table public.profiles            enable row level security;
alter table public.modules             enable row level security;
alter table public.module_permissions  enable row level security;
alter table public.app_settings        enable row level security;
alter table public.expense_categories  enable row level security;

-- profiles: any active family member can see the family list (names for
-- "paid by", sharing pickers, etc.). Users update their own row; the
-- protect_profile_columns trigger stops them changing role/active/email.
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated
  using (public.is_active_user() or id = (select auth.uid()));

drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles
  for update to authenticated
  using (id = (select auth.uid()) or public.is_admin())
  with check (id = (select auth.uid()) or public.is_admin());
-- No insert/delete policies: profiles are created by the auth trigger and
-- users are deactivated (never deleted) by Admin through the server.

-- modules
drop policy if exists modules_select on public.modules;
create policy modules_select on public.modules
  for select to authenticated using (public.is_active_user());

drop policy if exists modules_admin_write on public.modules;
create policy modules_admin_write on public.modules
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- module_permissions: users see their own grants; Admin manages all.
drop policy if exists module_permissions_select on public.module_permissions;
create policy module_permissions_select on public.module_permissions
  for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());

drop policy if exists module_permissions_admin_write on public.module_permissions;
create policy module_permissions_admin_write on public.module_permissions
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- app_settings
drop policy if exists app_settings_select on public.app_settings;
create policy app_settings_select on public.app_settings
  for select to authenticated using (public.is_active_user());

drop policy if exists app_settings_admin_write on public.app_settings;
create policy app_settings_admin_write on public.app_settings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- expense_categories: readable by anyone with Expenses access; Admin edits.
drop policy if exists expense_categories_select on public.expense_categories;
create policy expense_categories_select on public.expense_categories
  for select to authenticated using (public.has_module('expenses'));

drop policy if exists expense_categories_admin_write on public.expense_categories;
create policy expense_categories_admin_write on public.expense_categories
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- Owned module tables (owner_id / visibility / shared_with)
-- Same four policies for each (table → module key).
-- ---------------------------------------------------------------------------
do $$
declare t record;
begin
  for t in
    select * from (values
      ('fin_accounts', 'finance'),
      ('fin_income',   'finance'),
      ('expenses',     'expenses'),
      ('emis',         'emi'),
      ('goals',        'goals'),
      ('children',     'children'),
      ('activities',   'activities'),
      ('events',       'calendar'),
      ('trips',        'trips')
    ) as v(tbl, module)
  loop
    execute format('alter table public.%I enable row level security', t.tbl);

    execute format('drop policy if exists %I on public.%I', t.tbl || '_select', t.tbl);
    execute format(
      'create policy %I on public.%I for select to authenticated
         using (public.can_read_record(%L, owner_id, visibility, shared_with))',
      t.tbl || '_select', t.tbl, t.module);

    execute format('drop policy if exists %I on public.%I', t.tbl || '_insert', t.tbl);
    execute format(
      'create policy %I on public.%I for insert to authenticated
         with check (public.can_write_record(%L, owner_id))',
      t.tbl || '_insert', t.tbl, t.module);

    execute format('drop policy if exists %I on public.%I', t.tbl || '_update', t.tbl);
    execute format(
      'create policy %I on public.%I for update to authenticated
         using (public.can_write_record(%L, owner_id))
         with check (public.can_write_record(%L, owner_id))',
      t.tbl || '_update', t.tbl, t.module, t.module);

    execute format('drop policy if exists %I on public.%I', t.tbl || '_delete', t.tbl);
    execute format(
      'create policy %I on public.%I for delete to authenticated
         using (public.can_write_record(%L, owner_id))',
      t.tbl || '_delete', t.tbl, t.module);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Child (detail) tables inherit access from their parent record.
-- (table, fk column, parent table, module)
-- ---------------------------------------------------------------------------
do $$
declare t record;
begin
  for t in
    select * from (values
      ('emi_payments',       'emi_id',      'emis',       'emi'),
      ('goal_contributions', 'goal_id',     'goals',      'goals'),
      ('child_fees',         'child_id',    'children',   'children'),
      ('child_dates',        'child_id',    'children',   'children'),
      ('child_documents',    'child_id',    'children',   'children'),
      ('activity_schedules', 'activity_id', 'activities', 'activities'),
      ('trip_expenses',      'trip_id',     'trips',      'trips'),
      ('itinerary_items',    'trip_id',     'trips',      'trips'),
      ('packing_items',      'trip_id',     'trips',      'trips')
    ) as v(tbl, fk, parent, module)
  loop
    execute format('alter table public.%I enable row level security', t.tbl);

    execute format('drop policy if exists %I on public.%I', t.tbl || '_select', t.tbl);
    execute format(
      'create policy %I on public.%I for select to authenticated
         using (exists (select 1 from public.%I p where p.id = %I.%I
                        and public.can_read_record(%L, p.owner_id, p.visibility, p.shared_with)))',
      t.tbl || '_select', t.tbl, t.parent, t.tbl, t.fk, t.module);

    execute format('drop policy if exists %I on public.%I', t.tbl || '_write', t.tbl);
    execute format(
      'create policy %I on public.%I for all to authenticated
         using (exists (select 1 from public.%I p where p.id = %I.%I
                        and public.can_write_record(%L, p.owner_id)))
         with check (exists (select 1 from public.%I p where p.id = %I.%I
                        and public.can_write_record(%L, p.owner_id)))',
      t.tbl || '_write', t.tbl, t.parent, t.tbl, t.fk, t.module, t.parent, t.tbl, t.fk, t.module);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Reminders: visible to the owner and the recipients; owner/Admin edits.
-- ---------------------------------------------------------------------------
alter table public.reminders enable row level security;

drop policy if exists reminders_select on public.reminders;
create policy reminders_select on public.reminders
  for select to authenticated
  using (
    public.is_admin()
    or (public.has_module('reminders')
        and (owner_id = (select auth.uid()) or (select auth.uid()) = any (recipient_ids)))
  );

drop policy if exists reminders_insert on public.reminders;
create policy reminders_insert on public.reminders
  for insert to authenticated
  with check (public.can_write_record('reminders', owner_id));

drop policy if exists reminders_update on public.reminders;
create policy reminders_update on public.reminders
  for update to authenticated
  using (public.can_write_record('reminders', owner_id))
  with check (public.can_write_record('reminders', owner_id));

drop policy if exists reminders_delete on public.reminders;
create policy reminders_delete on public.reminders
  for delete to authenticated
  using (public.can_write_record('reminders', owner_id));

-- ---------------------------------------------------------------------------
-- Notifications: each user sees only their own. They can mark them read
-- (column-level grant below) and delete them. Created only by the system.
-- ---------------------------------------------------------------------------
alter table public.notifications enable row level security;

drop policy if exists notifications_select on public.notifications;
create policy notifications_select on public.notifications
  for select to authenticated
  using (user_id = (select auth.uid()) and public.is_active_user());

drop policy if exists notifications_update on public.notifications;
create policy notifications_update on public.notifications
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists notifications_delete on public.notifications;
create policy notifications_delete on public.notifications
  for delete to authenticated
  using (user_id = (select auth.uid()));

revoke insert, update on public.notifications from anon, authenticated;
grant update (is_read) on public.notifications to authenticated;

-- ---------------------------------------------------------------------------
-- The anon role (not logged in) gets nothing at all.
-- ---------------------------------------------------------------------------
revoke all on all tables in schema public from anon;
