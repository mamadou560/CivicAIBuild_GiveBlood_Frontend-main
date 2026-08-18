-- Link an existing donor row to the authenticated Supabase user by phone.
-- Used on first login when seed/manual donors exist without auth_user_id.

CREATE OR REPLACE FUNCTION public.link_donor_by_phone(p_phone text)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_donor_id bigint;
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT id INTO v_donor_id
  FROM public.donors
  WHERE auth_user_id = v_uid
  LIMIT 1;

  IF v_donor_id IS NOT NULL THEN
    RETURN v_donor_id;
  END IF;

  SELECT id INTO v_donor_id
  FROM public.donors
  WHERE phone = p_phone AND auth_user_id IS NULL
  FOR UPDATE;

  IF v_donor_id IS NULL THEN
    RAISE EXCEPTION 'Donor not found for phone %', p_phone USING ERRCODE = 'P0002';
  END IF;

  UPDATE public.donors
  SET auth_user_id = v_uid
  WHERE id = v_donor_id;

  RETURN v_donor_id;
END;
$$;

REVOKE ALL ON FUNCTION public.link_donor_by_phone(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.link_donor_by_phone(text) TO authenticated;
