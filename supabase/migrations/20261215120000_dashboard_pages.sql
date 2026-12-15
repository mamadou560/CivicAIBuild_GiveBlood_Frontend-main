-- Read access for the new dashboard pages.
-- Additive only: new SELECT policies and one read-only function.
--
--   Donor  : Notifications inbox  -> own notification_logs rows
--            Donation history     -> donor_response_history()
--   Staff  : Staff management     -> colleagues at the same hospital
--   Admin  : Users & staff        -> list admin accounts

-- ---------------------------------------------------------------------------
-- Donor: own notification log (inbox)
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS notification_logs_select_own ON public.notification_logs;
CREATE POLICY notification_logs_select_own ON public.notification_logs
FOR SELECT TO authenticated
USING (
  donor_id IN (
    SELECT d.id FROM public.donors d
    WHERE d.auth_user_id = auth.uid() AND d.is_active = TRUE
  )
);

-- Platform admins can read every notification log (delivery analytics).
DROP POLICY IF EXISTS notification_logs_select_platform_admin ON public.notification_logs;
CREATE POLICY notification_logs_select_platform_admin ON public.notification_logs
FOR SELECT TO authenticated
USING (public.is_platform_admin());

-- ---------------------------------------------------------------------------
-- Donor: response history, including closed requests.
-- blood_requests RLS only exposes open requests to donors, so history goes
-- through this function. It never returns patient_notes or contact details.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.donor_response_history()
RETURNS TABLE (
  response_id BIGINT,
  request_id BIGINT,
  response_status TEXT,
  responded_at TIMESTAMPTZ,
  arrived_at TIMESTAMPTZ,
  donated_at TIMESTAMPTZ,
  alerted_at TIMESTAMPTZ,
  blood_type TEXT,
  urgency urgency_type,
  request_status blood_request_status_type,
  hospital_name TEXT,
  hospital_city TEXT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    dr.id,
    br.id,
    dr.status::TEXT,
    dr.responded_at,
    dr.arrived_at,
    dr.donated_at,
    dr.created_at,
    bt.code,
    br.urgency,
    br.status,
    h.name,
    h.city
  FROM public.donors d
  JOIN public.donor_responses dr ON dr.donor_id = d.id
  JOIN public.blood_requests br ON br.id = dr.blood_request_id
  JOIN public.hospitals h ON h.id = br.hospital_id
  JOIN public.blood_types bt ON bt.id = br.blood_type_id
  WHERE d.auth_user_id = auth.uid()
    AND d.is_active = TRUE
  ORDER BY dr.created_at DESC
  LIMIT 200;
$$;

REVOKE ALL ON FUNCTION public.donor_response_history() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.donor_response_history() TO authenticated;

-- ---------------------------------------------------------------------------
-- Staff: see colleagues at the same hospital (staff management page).
-- staff_hospital_ids() is SECURITY DEFINER, so this does not recurse.
-- Changes to staff accounts go through server routes, not RLS.
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS hospital_staff_select_same_hospital ON public.hospital_staff;
CREATE POLICY hospital_staff_select_same_hospital ON public.hospital_staff
FOR SELECT TO authenticated
USING (hospital_id IN (SELECT public.staff_hospital_ids()));

-- ---------------------------------------------------------------------------
-- Admin: list admin accounts (users & staff page).
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS admins_select_platform_admin ON public.admins;
CREATE POLICY admins_select_platform_admin ON public.admins
FOR SELECT TO authenticated
USING (public.is_platform_admin());
