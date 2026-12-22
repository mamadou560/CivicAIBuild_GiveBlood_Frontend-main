-- Let a donor record their own blood group after registration (e.g. one who
-- ticked "I don't know my blood type"). protect_donor_columns() blocks direct
-- updates to blood_type_id, so this goes through a narrow SECURITY DEFINER RPC.
--
-- Rules:
--   * only the signed-in donor's own row;
--   * only one of the 8 real groups ('unknown' and 'any' are refused);
--   * not once a donation centre has verified the donor (is_verified): a
--     lab-confirmed group can only be changed by centre staff.
-- The group stays self-reported (is_verified unchanged) until a centre checks it.

CREATE OR REPLACE FUNCTION public.donor_set_blood_type(p_blood_type_code TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_type_id SMALLINT;
  v_donor_id BIGINT;
  v_verified BOOLEAN;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'UNAUTHENTICATED' USING ERRCODE = '42501';
  END IF;

  IF p_blood_type_code IS NULL
     OR p_blood_type_code NOT IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-') THEN
    RAISE EXCEPTION 'VALIDATION_FAILED' USING ERRCODE = '22023';
  END IF;

  SELECT id INTO v_type_id
  FROM public.blood_types
  WHERE code = p_blood_type_code;

  IF v_type_id IS NULL THEN
    RAISE EXCEPTION 'VALIDATION_FAILED' USING ERRCODE = '22023';
  END IF;

  SELECT id, is_verified INTO v_donor_id, v_verified
  FROM public.donors
  WHERE auth_user_id = auth.uid() AND is_active = TRUE;

  IF v_donor_id IS NULL THEN
    RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  IF v_verified THEN
    RAISE EXCEPTION 'BLOOD_TYPE_VERIFIED' USING ERRCODE = 'P0001';
  END IF;

  PERFORM public.bypass_protected_columns();

  UPDATE public.donors
  SET blood_type_id = v_type_id,
      updated_at = NOW()
  WHERE id = v_donor_id;
END;
$$;

REVOKE ALL ON FUNCTION public.donor_set_blood_type(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.donor_set_blood_type(TEXT) TO authenticated;
