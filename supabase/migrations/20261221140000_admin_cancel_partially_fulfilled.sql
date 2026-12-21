-- Let super admins cancel partially fulfilled Blood Requests too.
-- A partially fulfilled request is still active (alert waves keep going out),
-- so the admin must be able to stop it, not only fully open ones.

CREATE OR REPLACE FUNCTION public.admin_cancel_blood_request(p_request_id BIGINT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  UPDATE public.blood_requests
  SET status = 'cancelled', updated_at = NOW()
  WHERE id = p_request_id AND status IN ('open', 'partially_fulfilled');

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  UPDATE public.alert_waves
  SET status = 'cancelled'
  WHERE blood_request_id = p_request_id AND status = 'pending';
END;
$$;

REVOKE ALL ON FUNCTION public.admin_cancel_blood_request(BIGINT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_cancel_blood_request(BIGINT) TO authenticated;
