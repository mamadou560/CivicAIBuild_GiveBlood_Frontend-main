-- Close Blood Requests once they pass expires_at.
-- Donors stop seeing a request at expires_at (donor_active_requests filters on it),
-- but nothing set status = 'expired', so hospital and admin dashboards kept
-- listing it as open. Requires pg_cron (20261216120000_alert_waves_pg_cron.sql).

CREATE OR REPLACE FUNCTION public.expire_overdue_blood_requests()
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count INT;
BEGIN
  UPDATE public.blood_requests
  SET status = 'expired', updated_at = NOW()
  WHERE status IN ('open', 'partially_fulfilled')
    AND expires_at <= NOW();

  GET DIAGNOSTICS v_count = ROW_COUNT;

  -- Waves still pending for closed requests will never be sent.
  PERFORM public.cancel_stale_alert_waves();

  RETURN COALESCE(v_count, 0);
END;
$$;

REVOKE ALL ON FUNCTION public.expire_overdue_blood_requests() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.expire_overdue_blood_requests() TO service_role;

SELECT cron.unschedule(jobid)
FROM cron.job
WHERE jobname = 'expire-blood-requests';

SELECT cron.schedule(
  'expire-blood-requests',
  '*/2 * * * *',
  $$ SELECT public.expire_overdue_blood_requests(); $$
);
