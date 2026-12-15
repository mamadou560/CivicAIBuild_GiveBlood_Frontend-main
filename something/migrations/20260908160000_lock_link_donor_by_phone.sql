-- link_donor_by_phone must attach only the signed-in user's own phone.
-- Callers cannot pass an arbitrary p_phone to claim an unlinked donor.

CREATE OR REPLACE FUNCTION public.link_donor_by_phone(p_phone text)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_donor_id bigint;
  v_uid uuid := auth.uid();
  v_auth_phone text;
  v_auth_email text;
  v_session_digits text;
  v_arg_digits text;
  v_lookup_phone text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;

  SELECT u.phone, u.email
  INTO v_auth_phone, v_auth_email
  FROM auth.users u
  WHERE u.id = v_uid;

  v_session_digits := regexp_replace(COALESCE(v_auth_phone, ''), '[^0-9]', '', 'g');

  IF v_session_digits = '' AND v_auth_email IS NOT NULL THEN
    v_session_digits := COALESCE(
      regexp_replace(
        substring(v_auth_email from '^dev\+([0-9]+)@giveblood\.local$'),
        '[^0-9]',
        '',
        'g'
      ),
      ''
    );
  END IF;

  IF v_session_digits = '' THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  v_arg_digits := regexp_replace(COALESCE(p_phone, ''), '[^0-9]', '', 'g');
  IF v_arg_digits <> '' AND v_arg_digits <> v_session_digits THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  IF v_session_digits LIKE '220%' THEN
    v_lookup_phone := '+' || v_session_digits;
  ELSIF length(v_session_digits) = 7 THEN
    v_lookup_phone := '+220' || v_session_digits;
  ELSE
    v_lookup_phone := '+' || v_session_digits;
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
  WHERE phone = v_lookup_phone AND auth_user_id IS NULL
  FOR UPDATE;

  IF v_donor_id IS NULL THEN
    RAISE EXCEPTION 'Donor not found for phone %', v_lookup_phone USING ERRCODE = 'P0002';
  END IF;

  UPDATE public.donors
  SET auth_user_id = v_uid
  WHERE id = v_donor_id;

  RETURN v_donor_id;
END;
$$;

REVOKE ALL ON FUNCTION public.link_donor_by_phone(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.link_donor_by_phone(text) TO authenticated;
