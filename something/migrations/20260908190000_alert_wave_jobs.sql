-- Durable alert waves + job helpers.
-- Wave 2/3 must not depend on the hospital browser tab.
-- Do not re-run older migrations.

-- One row per request × wave (retry-safe).
DELETE FROM public.alert_waves a
USING public.alert_waves b
WHERE a.blood_request_id = b.blood_request_id
  AND a.wave_number = b.wave_number
  AND a.id < b.id;

CREATE UNIQUE INDEX IF NOT EXISTS alert_waves_request_wave_uidx
  ON public.alert_waves (blood_request_id, wave_number);

-- Drop pending waves when the Blood Request is no longer active.
CREATE OR REPLACE FUNCTION public.cancel_stale_alert_waves()
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count INT;
BEGIN
  UPDATE public.alert_waves w
  SET status = 'cancelled'
  FROM public.blood_requests br
  WHERE w.blood_request_id = br.id
    AND w.status = 'pending'
    AND br.status NOT IN ('open', 'partially_fulfilled');

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN COALESCE(v_count, 0);
END;
$$;

-- Atomically claim due Wave 2/3 rows for the server job.
CREATE OR REPLACE FUNCTION public.claim_due_alert_waves(p_limit INT DEFAULT 20)
RETURNS SETOF public.alert_waves
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_limit INT := GREATEST(1, LEAST(COALESCE(p_limit, 20), 50));
BEGIN
  RETURN QUERY
  WITH due AS (
    SELECT w.id
    FROM public.alert_waves w
    INNER JOIN public.blood_requests br ON br.id = w.blood_request_id
    WHERE w.status = 'pending'
      AND w.scheduled_at <= NOW()
      AND br.status IN ('open', 'partially_fulfilled')
    ORDER BY w.scheduled_at ASC
    LIMIT v_limit
    FOR UPDATE OF w SKIP LOCKED
  )
  UPDATE public.alert_waves w
  SET
    status = 'dispatched',
    dispatched_at = NOW()
  FROM due
  WHERE w.id = due.id
  RETURNING w.*;
END;
$$;

REVOKE ALL ON FUNCTION public.cancel_stale_alert_waves() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.claim_due_alert_waves(INT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cancel_stale_alert_waves() TO service_role;
GRANT EXECUTE ON FUNCTION public.claim_due_alert_waves(INT) TO service_role;
