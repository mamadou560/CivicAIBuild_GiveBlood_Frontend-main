-- Dispatch due alert waves from inside Supabase, even when no one has the app open.
-- GitHub Actions schedules are throttled (runs can be hours late), so pg_cron
-- calls the app's job endpoint every 2 minutes. The endpoint is idempotent
-- (claim_due_alert_waves hands out each due wave once).
--
-- Prerequisites, set once outside git because they hold the secret:
--   select vault.create_secret('<CRON_SECRET>', 'alert_waves_cron_secret');
--   select vault.create_secret('https://<app-domain>', 'alert_waves_app_url');
--
-- To remove: select cron.unschedule('alert-waves');

create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.unschedule(jobid)
from cron.job
where jobname = 'alert-waves';

select cron.schedule(
  'alert-waves',
  '*/2 * * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'alert_waves_app_url')
      || '/api/jobs/alert-waves',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (
        select decrypted_secret from vault.decrypted_secrets where name = 'alert_waves_cron_secret'
      )
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000
  );
  $$
);
