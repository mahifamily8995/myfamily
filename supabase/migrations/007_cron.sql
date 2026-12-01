-- =============================================================================
-- VALVIYAZH · 007_cron.sql
-- Scheduled reminder job. Run LAST, AFTER you have deployed the
-- 'send-notifications' Edge Function (see SETUP.md, step 4).
--
-- BEFORE RUNNING: replace the two placeholders below:
--   YOUR-PROJECT-REF   → your Supabase project ref (from the project URL)
--   YOUR-CRON-SECRET   → the same random string you set as the CRON_SECRET
--                        secret on the Edge Function
-- =============================================================================

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Store the URL and secret in Supabase Vault (encrypted), not in the job text.
do $$
begin
  if exists (select 1 from vault.secrets where name = 'valviyazh_project_url') then
    perform vault.update_secret(
      (select id from vault.secrets where name = 'valviyazh_project_url'),
      'https://YOUR-PROJECT-REF.supabase.co');
  else
    perform vault.create_secret('https://YOUR-PROJECT-REF.supabase.co', 'valviyazh_project_url');
  end if;

  if exists (select 1 from vault.secrets where name = 'valviyazh_cron_secret') then
    perform vault.update_secret(
      (select id from vault.secrets where name = 'valviyazh_cron_secret'),
      'YOUR-CRON-SECRET');
  else
    perform vault.create_secret('YOUR-CRON-SECRET', 'valviyazh_cron_secret');
  end if;
end $$;

-- Remove an older copy of the job if you run this file again.
do $$
begin
  perform cron.unschedule('valviyazh-reminders');
exception when others then null;
end $$;

-- Every 15 minutes:
--   1) create in-app notifications + queue emails (process_due_reminders)
--   2) ask the Edge Function to send queued emails (Resend) and phone pushes
select cron.schedule(
  'valviyazh-reminders',
  '*/15 * * * *',
  $job$
    select public.process_due_reminders();
    select net.http_post(
      url     := (select decrypted_secret from vault.decrypted_secrets where name = 'valviyazh_project_url')
                 || '/functions/v1/send-notifications',
      headers := jsonb_build_object(
                   'Content-Type', 'application/json',
                   'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'valviyazh_cron_secret')
                 ),
      body    := '{}'::jsonb,
      timeout_milliseconds := 20000
    );
  $job$
);

-- Check it:   select * from cron.job;
-- History:    select * from cron.job_run_details order by start_time desc limit 20;
-- Run now:    select public.process_due_reminders();
