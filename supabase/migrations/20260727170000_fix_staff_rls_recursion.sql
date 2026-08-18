-- Fix infinite RLS recursion between donors and donor_responses.
-- Policies must not query each other under RLS; use SECURITY DEFINER helpers.

CREATE OR REPLACE FUNCTION public.staff_hospital_ids()
RETURNS SETOF BIGINT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT hospital_id
  FROM public.hospital_staff
  WHERE auth_user_id = auth.uid() AND is_active = TRUE;
$$;

CREATE OR REPLACE FUNCTION public.blood_request_ids_for_staff()
RETURNS SETOF BIGINT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT br.id
  FROM public.blood_requests br
  WHERE br.hospital_id IN (SELECT public.staff_hospital_ids());
$$;

CREATE OR REPLACE FUNCTION public.donor_ids_for_staff_hospital()
RETURNS SETOF BIGINT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT dr.donor_id
  FROM public.donor_responses dr
  WHERE dr.blood_request_id IN (SELECT public.blood_request_ids_for_staff());
$$;

REVOKE ALL ON FUNCTION public.staff_hospital_ids() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.blood_request_ids_for_staff() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.donor_ids_for_staff_hospital() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.staff_hospital_ids() TO authenticated;
GRANT EXECUTE ON FUNCTION public.blood_request_ids_for_staff() TO authenticated;
GRANT EXECUTE ON FUNCTION public.donor_ids_for_staff_hospital() TO authenticated;

-- Replace recursive staff policies with helper-based ones.
DROP POLICY IF EXISTS donor_responses_select_staff_hospital ON public.donor_responses;
CREATE POLICY donor_responses_select_staff_hospital ON public.donor_responses
  FOR SELECT TO authenticated
  USING (blood_request_id IN (SELECT public.blood_request_ids_for_staff()));

DROP POLICY IF EXISTS donors_select_staff_hospital_responses ON public.donors;
CREATE POLICY donors_select_staff_hospital_responses ON public.donors
  FOR SELECT TO authenticated
  USING (id IN (SELECT public.donor_ids_for_staff_hospital()));

-- Keep blood_requests staff select consistent (no cross-table RLS subquery).
DROP POLICY IF EXISTS blood_requests_select_staff_hospital ON public.blood_requests;
CREATE POLICY blood_requests_select_staff_hospital ON public.blood_requests
  FOR SELECT TO authenticated
  USING (hospital_id IN (SELECT public.staff_hospital_ids()));

DROP POLICY IF EXISTS blood_requests_insert_staff ON public.blood_requests;
CREATE POLICY blood_requests_insert_staff ON public.blood_requests
  FOR INSERT TO authenticated
  WITH CHECK (
    hospital_id IN (SELECT public.staff_hospital_ids())
    AND staff_id IN (
      SELECT id
      FROM public.hospital_staff
      WHERE auth_user_id = auth.uid() AND is_active = TRUE
    )
  );
