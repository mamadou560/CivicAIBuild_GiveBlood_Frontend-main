-- Hospital request tracking: staff can read respondent donors; RPCs for arrived/donated.

DROP POLICY IF EXISTS donors_select_staff_hospital_responses ON public.donors;
CREATE POLICY donors_select_staff_hospital_responses ON public.donors
  FOR SELECT TO authenticated
  USING (
    id IN (
      SELECT dr.donor_id
      FROM public.donor_responses dr
      JOIN public.blood_requests br ON br.id = dr.blood_request_id
      WHERE br.hospital_id IN (
        SELECT hospital_id
        FROM public.hospital_staff
        WHERE auth_user_id = auth.uid() AND is_active = TRUE
      )
    )
  );

CREATE OR REPLACE FUNCTION public.staff_mark_response_arrived(p_response_id BIGINT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_hospital_id BIGINT;
  v_status TEXT;
  v_arrived TIMESTAMPTZ;
BEGIN
  SELECT br.hospital_id, dr.status::TEXT, dr.arrived_at
  INTO v_hospital_id, v_status, v_arrived
  FROM public.donor_responses dr
  JOIN public.blood_requests br ON br.id = dr.blood_request_id
  WHERE dr.id = p_response_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.hospital_staff
    WHERE auth_user_id = auth.uid()
      AND is_active = TRUE
      AND hospital_id = v_hospital_id
  ) THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  IF v_status <> 'accepted' OR v_arrived IS NOT NULL THEN
    RAISE EXCEPTION 'CONFLICT' USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.donor_responses
  SET arrived_at = NOW()
  WHERE id = p_response_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.staff_mark_response_donated(p_response_id BIGINT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_hospital_id BIGINT;
  v_request_id BIGINT;
  v_donor_id BIGINT;
  v_blood_type_id SMALLINT;
  v_arrived TIMESTAMPTZ;
  v_donated TIMESTAMPTZ;
  v_units_needed INT;
  v_units_fulfilled INT;
BEGIN
  SELECT
    br.hospital_id,
    br.id,
    br.units_needed,
    br.units_fulfilled,
    dr.donor_id,
    dr.arrived_at,
    dr.donated_at,
    d.blood_type_id
  INTO
    v_hospital_id,
    v_request_id,
    v_units_needed,
    v_units_fulfilled,
    v_donor_id,
    v_arrived,
    v_donated,
    v_blood_type_id
  FROM public.donor_responses dr
  JOIN public.blood_requests br ON br.id = dr.blood_request_id
  JOIN public.donors d ON d.id = dr.donor_id
  WHERE dr.id = p_response_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.hospital_staff
    WHERE auth_user_id = auth.uid()
      AND is_active = TRUE
      AND hospital_id = v_hospital_id
  ) THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  IF v_arrived IS NULL OR v_donated IS NOT NULL THEN
    RAISE EXCEPTION 'CONFLICT' USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.donor_responses
  SET donated_at = NOW()
  WHERE id = p_response_id;

  UPDATE public.blood_requests
  SET
    units_fulfilled = units_fulfilled + 1,
    status = CASE
      WHEN units_fulfilled + 1 >= units_needed THEN 'fulfilled'::blood_request_status_type
      WHEN units_fulfilled + 1 > 0 THEN 'partially_fulfilled'::blood_request_status_type
      ELSE status
    END,
    updated_at = NOW()
  WHERE id = v_request_id;

  INSERT INTO public.donations (
    donor_id, hospital_id, blood_request_id, blood_type_id, donated_at
  ) VALUES (
    v_donor_id, v_hospital_id, v_request_id, v_blood_type_id, NOW()
  );

  UPDATE public.donors
  SET
    last_donation_date = CURRENT_DATE,
    next_eligible_date = CURRENT_DATE + 90,
    total_donations = total_donations + 1,
    updated_at = NOW()
  WHERE id = v_donor_id;
END;
$$;

REVOKE ALL ON FUNCTION public.staff_mark_response_arrived(BIGINT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.staff_mark_response_donated(BIGINT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.staff_mark_response_arrived(BIGINT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.staff_mark_response_donated(BIGINT) TO authenticated;
