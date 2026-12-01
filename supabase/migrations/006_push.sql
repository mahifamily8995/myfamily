-- =============================================================================
-- VALVIYAZH · 006_push.sql
-- Phone push notifications (Web Push for the installed app on Android / iOS).
-- Run SIXTH (after 005_seed.sql), before 007_cron.sql.
-- =============================================================================

-- One row per device/browser that turned on notifications.
create table if not exists public.push_subscriptions (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  endpoint      text not null unique,
  p256dh        text not null,
  auth          text not null,
  user_agent    text,
  created_at    timestamptz not null default now(),
  last_used_at  timestamptz
);
create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id);

grant select, insert, update, delete on public.push_subscriptions to authenticated, service_role;

alter table public.push_subscriptions enable row level security;

-- Users manage only their own devices.
drop policy if exists push_subscriptions_own on public.push_subscriptions;
create policy push_subscriptions_own on public.push_subscriptions
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.is_active_user());

-- Every new notification is queued for push (the Edge Function sends it to
-- all of that user's devices; users with no devices are marked 'skipped').
alter table public.notifications
  add column if not exists push_status text not null default 'pending'
    check (push_status in ('none','pending','sending','sent','failed','skipped')),
  add column if not exists push_sent_at timestamptz;

create index if not exists notifications_push_idx on public.notifications (push_status)
  where push_status = 'pending';

-- Atomically claim a batch of pending pushes (service role only).
create or replace function public.claim_pending_pushes(p_limit int default 100)
returns table (id uuid, user_id uuid, title text, body text, link text)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
begin
  update public.notifications
     set push_status = 'pending'
   where push_status = 'sending' and push_sent_at is null
     and created_at < now() - interval '30 minutes';

  -- Don't push very old notifications (e.g. after a long outage).
  update public.notifications
     set push_status = 'skipped'
   where push_status = 'pending' and created_at < now() - interval '1 day';

  return query
  with picked as (
    select n.id from public.notifications n
    where n.push_status = 'pending'
    order by n.created_at
    limit p_limit
    for update skip locked
  )
  update public.notifications n
     set push_status = 'sending'
    from picked
   where n.id = picked.id
  returning n.id, n.user_id, n.title, n.body, n.link;
end $$;

revoke execute on function public.claim_pending_pushes(int) from public, anon, authenticated;
grant execute on function public.claim_pending_pushes(int) to service_role;

-- Users may not change push columns themselves (they can only mark read).
revoke update on public.notifications from authenticated;
grant update (is_read) on public.notifications to authenticated;
