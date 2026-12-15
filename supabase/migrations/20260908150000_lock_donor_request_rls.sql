-- Lock donor self-updates, hide patient/contact data, scope alerts to matched
-- donors, and allow hospital staff to persist matching waves.

-- ---------------------------------------------------------------------------
-- Bypass GUC: SECURITY DEFINER RPCs set this so column-guard triggers allow
-- staff/system writes (verify, arrived, donated).
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.bypass_protected_columns()
RETURNS VOID
LANGUAGE plpgsql
AS $$
BEGIN
  PERFORM set_config('giveblood.bypass_protect', 'on', true);
END;
$$;

REVOKE ALL ON FUNCTION public.bypass_protected_columns() FROM PUBLIC;

-- ---------------------------------------------------------------------------
-- Donors: authenticated users may only change profile/availability fields.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.protect_donor_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF current_setting('giveblood.bypass_protect', true) = 'on' THEN
    RETURN NEW;
  END IF;
  -- service_role / no JWT (skip-OTP admin client) may write anything
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  NEW.auth_user_id := OLD.auth_user_id;
  NEW.blood_type_id := OLD.blood_type_id;
  NEW.age := OLD.age;
  NEW.gender := OLD.gender;
  NEW.is_verified := OLD.is_verified;
  NEW.last_donation_date := OLD.last_donation_date;
  NEW.next_eligible_date := OLD.next_eligible_date;
  NEW.total_donations := OLD.total_donations;
  NEW.is_active := OLD.is_active;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS donors_protect_columns ON public.donors;
CREATE TRIGGER donors_protect_columns
  BEFORE UPDATE ON public.donors
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_donor_columns();

-- Donor responses: donors may only move no_response → accepted/declined.
CREATE OR REPLACE FUNCTION public.protect_donor_response_columns()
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

  NEW.donor_id := OLD.donor_id;
  NEW.blood_request_id := OLD.blood_request_id;
  NEW.arrived_at := OLD.arrived_at;
  NEW.donated_at := OLD.donated_at;

  IF OLD.status IS DISTINCT FROM 'no_response'
     AND NEW.status IS DISTINCT FROM OLD.status THEN
    RAISE EXCEPTION 'CONFLICT' USING ERRCODE = 'P0001';
  END IF;

  IF NEW.status NOT IN ('no_response', 'accepted', 'declined') THEN
    RAISE EXCEPTION 'VALIDATION_FAILED' USING ERRCODE = '22023';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS donor_responses_protect_columns ON public.donor_responses;
CREATE TRIGGER donor_responses_protect_columns
  BEFORE UPDATE ON public.donor_responses
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_donor_response_columns();

-- ---------------------------------------------------------------------------
-- Staff RPCs must set the bypass GUC before updating protected columns.
-- ---------------------------------------------------------------------------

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

  PERFORM public.bypass_protected_columns();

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

  PERFORM public.bypass_protected_columns();

  UPDATE public.donor_responses
  SET donated_at = NOW()
  WHERE id = p_response_id;

  UPDATE public.blood_requests
  SET
    units_fulfilled = units_fulfilled + 1,
    status = CASE
      WHEN units_fulfilled + 1 >= v_units_needed THEN 'fulfilled'::blood_request_status_type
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

-- ---------------------------------------------------------------------------
-- Blood requests: donors no longer SELECT the table (patient_notes + contact).
-- Staff keep hospital-scoped SELECT. Matching needs INSERT/UPDATE.
-- ---------------------------------------------------------------------------

DROP POLICY IF EXISTS blood_requests_select_open ON public.blood_requests;

DROP POLICY IF EXISTS blood_requests_update_staff ON public.blood_requests;
CREATE POLICY blood_requests_update_staff ON public.blood_requests
  FOR UPDATE TO authenticated
  USING (hospital_id IN (SELECT public.staff_hospital_ids()))
  WITH CHECK (hospital_id IN (SELECT public.staff_hospital_ids()));

DROP POLICY IF EXISTS donor_responses_insert_staff ON public.donor_responses;
CREATE POLICY donor_responses_insert_staff ON public.donor_responses
  FOR INSERT TO authenticated
  WITH CHECK (
    status = 'no_response'
    AND blood_request_id IN (SELECT public.blood_request_ids_for_staff())
  );

-- ---------------------------------------------------------------------------
-- alert_waves / notification_logs / admins: enable RLS (deny by default).
-- ---------------------------------------------------------------------------

ALTER TABLE public.alert_waves ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS alert_waves_select_staff ON public.alert_waves;
CREATE POLICY alert_waves_select_staff ON public.alert_waves
  FOR SELECT TO authenticated
  USING (blood_request_id IN (SELECT public.blood_request_ids_for_staff()));

DROP POLICY IF EXISTS alert_waves_insert_staff ON public.alert_waves;
CREATE POLICY alert_waves_insert_staff ON public.alert_waves
  FOR INSERT TO authenticated
  WITH CHECK (blood_request_id IN (SELECT public.blood_request_ids_for_staff()));

-- ---------------------------------------------------------------------------
-- Donor-safe request feed (no patient_notes; contact only after accept).
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.donor_active_requests()
RETURNS TABLE (
  id BIGINT,
  blood_type TEXT,
  units_needed INT,
  urgency urgency_type,
  status blood_request_status_type,
  hospital_name TEXT,
  hospital_city TEXT,
  hospital_latitude DOUBLE PRECISION,
  hospital_longitude DOUBLE PRECISION,
  contact_name TEXT,
  contact_phone TEXT,
  my_response TEXT,
  created_at TIMESTAMPTZ
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    br.id,
    bt.code,
    br.units_needed,
    br.urgency,
    br.status,
    h.name,
    h.city,
    h.latitude::DOUBLE PRECISION,
    h.longitude::DOUBLE PRECISION,
    CASE WHEN dr.status = 'accepted' THEN br.contact_name ELSE NULL END,
    CASE WHEN dr.status = 'accepted' THEN br.contact_phone ELSE NULL END,
    dr.status::TEXT,
    br.created_at
  FROM public.donors d
  JOIN public.donor_responses dr ON dr.donor_id = d.id
  JOIN public.blood_requests br ON br.id = dr.blood_request_id
  JOIN public.hospitals h ON h.id = br.hospital_id
  JOIN public.blood_types bt ON bt.id = br.blood_type_id
  WHERE d.auth_user_id = auth.uid()
    AND d.is_active = TRUE
    AND dr.status = 'no_response'
    AND br.status IN ('open', 'partially_fulfilled')
    AND br.expires_at > NOW()
  ORDER BY br.created_at DESC;
$$;

CREATE OR REPLACE FUNCTION public.donor_request_by_id(p_request_id BIGINT)
RETURNS TABLE (
  id BIGINT,
  blood_type TEXT,
  units_needed INT,
  urgency urgency_type,
  status blood_request_status_type,
  hospital_name TEXT,
  hospital_city TEXT,
  hospital_latitude DOUBLE PRECISION,
  hospital_longitude DOUBLE PRECISION,
  contact_name TEXT,
  contact_phone TEXT,
  my_response TEXT,
  created_at TIMESTAMPTZ
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    br.id,
    bt.code,
    br.units_needed,
    br.urgency,
    br.status,
    h.name,
    h.city,
    h.latitude::DOUBLE PRECISION,
    h.longitude::DOUBLE PRECISION,
    CASE WHEN dr.status = 'accepted' THEN br.contact_name ELSE NULL END,
    CASE WHEN dr.status = 'accepted' THEN br.contact_phone ELSE NULL END,
    dr.status::TEXT,
    br.created_at
  FROM public.donors d
  JOIN public.donor_responses dr ON dr.donor_id = d.id
  JOIN public.blood_requests br ON br.id = dr.blood_request_id
  JOIN public.hospitals h ON h.id = br.hospital_id
  JOIN public.blood_types bt ON bt.id = br.blood_type_id
  WHERE d.auth_user_id = auth.uid()
    AND d.is_active = TRUE
    AND br.id = p_request_id;
$$;

CREATE OR REPLACE FUNCTION public.donor_respond_to_request(
  p_request_id BIGINT,
  p_status TEXT
)
RETURNS TABLE (
  id BIGINT,
  blood_request_id BIGINT,
  donor_id BIGINT,
  status donor_response_status_type,
  responded_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_donor_id BIGINT;
  v_available BOOLEAN;
  v_eligible_date DATE;
  v_request_status blood_request_status_type;
  v_expires TIMESTAMPTZ;
  v_existing_status donor_response_status_type;
  v_response_id BIGINT;
  v_now TIMESTAMPTZ := NOW();
BEGIN
  IF p_status NOT IN ('accepted', 'declined') THEN
    RAISE EXCEPTION 'VALIDATION_FAILED' USING ERRCODE = '22023';
  END IF;

  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'UNAUTHENTICATED' USING ERRCODE = '28000';
  END IF;

  SELECT d.id, d.is_available, d.next_eligible_date
  INTO v_donor_id, v_available, v_eligible_date
  FROM public.donors d
  WHERE d.auth_user_id = auth.uid() AND d.is_active = TRUE
  LIMIT 1;

  IF v_donor_id IS NULL THEN
    RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  SELECT br.status, br.expires_at, dr.status, dr.id
  INTO v_request_status, v_expires, v_existing_status, v_response_id
  FROM public.donor_responses dr
  JOIN public.blood_requests br ON br.id = dr.blood_request_id
  WHERE dr.blood_request_id = p_request_id
    AND dr.donor_id = v_donor_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  IF v_request_status NOT IN ('open', 'partially_fulfilled')
     OR v_expires <= v_now THEN
    RAISE EXCEPTION 'CONFLICT' USING ERRCODE = 'P0001';
  END IF;

  IF v_existing_status <> 'no_response' THEN
    RAISE EXCEPTION 'CONFLICT' USING ERRCODE = 'P0001';
  END IF;

  IF p_status = 'accepted' THEN
    IF NOT v_available THEN
      RAISE EXCEPTION 'NOT_AVAILABLE' USING ERRCODE = '42501';
    END IF;
    IF v_eligible_date IS NOT NULL AND v_eligible_date > CURRENT_DATE THEN
      RAISE EXCEPTION 'NOT_ELIGIBLE' USING ERRCODE = '42501';
    END IF;
  END IF;

  PERFORM public.bypass_protected_columns();

  RETURN QUERY
  UPDATE public.donor_responses
  SET status = p_status::donor_response_status_type, responded_at = v_now
  WHERE donor_responses.id = v_response_id
  RETURNING
    donor_responses.id,
    donor_responses.blood_request_id,
    donor_responses.donor_id,
    donor_responses.status,
    donor_responses.responded_at;
END;
$$;

REVOKE ALL ON FUNCTION public.donor_active_requests() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.donor_request_by_id(BIGINT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.donor_respond_to_request(BIGINT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.donor_active_requests() TO authenticated;
GRANT EXECUTE ON FUNCTION public.donor_request_by_id(BIGINT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.donor_respond_to_request(BIGINT, TEXT) TO authenticated;
