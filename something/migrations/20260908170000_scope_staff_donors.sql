-- Scope staff donor directory + verify to this hospital's catchment.
-- Matching still needs nationwide candidates via a SECURITY DEFINER RPC.
-- Lock hospital_id / role on staff self-update.

-- ---------------------------------------------------------------------------
-- Catchment: responses or donations at this hospital, or same city.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.donor_ids_for_staff_hospital()
RETURNS SETOF BIGINT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT dr.donor_id
  FROM public.donor_responses dr
  WHERE dr.blood_request_id IN (SELECT public.blood_request_ids_for_staff())
  UNION
  SELECT don.donor_id
  FROM public.donations don
  WHERE don.hospital_id IN (SELECT public.staff_hospital_ids())
  UNION
  SELECT d.id
  FROM public.donors d
  WHERE d.is_active = TRUE
    AND d.city IN (
      SELECT h.city
      FROM public.hospitals h
      WHERE h.id IN (SELECT public.staff_hospital_ids())
    );
$$;

DROP POLICY IF EXISTS donors_select_staff_directory ON public.donors;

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

  IF p_donor_id NOT IN (SELECT public.donor_ids_for_staff_hospital()) THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  SELECT id INTO v_type_id
  FROM public.blood_types
  WHERE code = p_blood_type_code
  LIMIT 1;

  IF v_type_id IS NULL OR p_blood_type_code = 'any' THEN
    RAISE EXCEPTION 'VALIDATION_FAILED' USING ERRCODE = '22023';
  END IF;

  PERFORM public.bypass_protected_columns();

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

-- ---------------------------------------------------------------------------
-- Matching candidates (no phone/name). Caller must own the request's hospital.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.staff_match_candidates(p_request_id BIGINT)
RETURNS TABLE (
  id BIGINT,
  blood_type TEXT,
  is_verified BOOLEAN,
  is_available BOOLEAN,
  is_active BOOLEAN,
  next_eligible_date DATE,
  total_donations INT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  city TEXT
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_two_hours_ago TIMESTAMPTZ := NOW() - INTERVAL '2 hours';
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'UNAUTHENTICATED' USING ERRCODE = '28000';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.blood_requests br
    WHERE br.id = p_request_id
      AND br.hospital_id IN (SELECT public.staff_hospital_ids())
  ) THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    d.id,
    bt.code,
    d.is_verified,
    d.is_available,
    d.is_active,
    d.next_eligible_date,
    d.total_donations,
    d.latitude::DOUBLE PRECISION,
    d.longitude::DOUBLE PRECISION,
    d.city
  FROM public.donors d
  JOIN public.blood_types bt ON bt.id = d.blood_type_id
  WHERE d.is_active = TRUE
    AND d.id NOT IN (
      SELECT dr.donor_id
      FROM public.donor_responses dr
      WHERE dr.blood_request_id = p_request_id
    )
    AND d.id NOT IN (
      SELECT dr.donor_id
      FROM public.donor_responses dr
      WHERE dr.status = 'declined'
        AND dr.responded_at > v_two_hours_ago
    );
END;
$$;

REVOKE ALL ON FUNCTION public.staff_match_candidates(BIGINT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.staff_match_candidates(BIGINT) TO authenticated;

-- ---------------------------------------------------------------------------
-- Staff cannot change hospital_id, role, email, or active flag themselves.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.protect_hospital_staff_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF current_setting('giveblood.bypass_protect', true) = 'on' THEN
    RETURN NEW;
  END IF;
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  NEW.hospital_id := OLD.hospital_id;
  NEW.role := OLD.role;
  NEW.auth_user_id := OLD.auth_user_id;
  NEW.is_active := OLD.is_active;
  NEW.email := OLD.email;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS hospital_staff_protect_columns ON public.hospital_staff;
CREATE TRIGGER hospital_staff_protect_columns
  BEFORE UPDATE ON public.hospital_staff
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_hospital_staff_columns();

-- Hospital settings may change phone + hours only.
CREATE OR REPLACE FUNCTION public.protect_hospital_identity_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF current_setting('giveblood.bypass_protect', true) = 'on' THEN
    RETURN NEW;
  END IF;
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  NEW.name := OLD.name;
  NEW.city := OLD.city;
  NEW.region := OLD.region;
  NEW.latitude := OLD.latitude;
  NEW.longitude := OLD.longitude;
  NEW.is_active := OLD.is_active;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS hospitals_protect_identity ON public.hospitals;
CREATE TRIGGER hospitals_protect_identity
  BEFORE UPDATE ON public.hospitals
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_hospital_identity_columns();
