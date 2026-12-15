-- Hospital donor directory: staff can list active donors + verify blood type.

CREATE OR REPLACE FUNCTION public.is_active_hospital_staff()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.hospital_staff
    WHERE auth_user_id = auth.uid() AND is_active = TRUE
  );
$$;

REVOKE ALL ON FUNCTION public.is_active_hospital_staff() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_active_hospital_staff() TO authenticated;

DROP POLICY IF EXISTS donors_select_staff_directory ON public.donors;
CREATE POLICY donors_select_staff_directory ON public.donors
  FOR SELECT TO authenticated
  USING (public.is_active_hospital_staff() AND is_active = TRUE);

CREATE OR REPLACE FUNCTION public.staff_verify_donor(
  p_donor_id BIGINT,
  p_blood_type_code TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_type_id SMALLINT;
BEGIN
  IF NOT public.is_active_hospital_staff() THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  SELECT id INTO v_type_id
  FROM public.blood_types
  WHERE code = p_blood_type_code
  LIMIT 1;

  IF v_type_id IS NULL OR p_blood_type_code = 'any' THEN
    RAISE EXCEPTION 'VALIDATION_FAILED' USING ERRCODE = '22023';
  END IF;

  UPDATE public.donors
  SET
    blood_type_id = v_type_id,
    is_verified = TRUE,
    updated_at = NOW()
  WHERE id = p_donor_id AND is_active = TRUE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.staff_verify_donor(BIGINT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.staff_verify_donor(BIGINT, TEXT) TO authenticated;
