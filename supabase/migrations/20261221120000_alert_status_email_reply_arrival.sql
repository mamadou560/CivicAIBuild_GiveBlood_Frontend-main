-- Alert delivery status, one-tap email replies, and arrival tracking.
-- Additive only: new columns default to NULL and every existing function keeps
-- its behaviour, so the currently deployed frontend keeps working.

-- ---------------------------------------------------------------------------
-- Columns
-- ---------------------------------------------------------------------------
ALTER TABLE public.notification_logs
  ADD COLUMN IF NOT EXISTS error_message TEXT;

ALTER TABLE public.donor_responses
  ADD COLUMN IF NOT EXISTS en_route_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS no_show_at TIMESTAMPTZ;

-- Donors may not set tracking columns directly; only the RPCs below can.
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
  NEW.en_route_at := OLD.en_route_at;
  NEW.no_show_at := OLD.no_show_at;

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

-- ---------------------------------------------------------------------------
-- Staff: latest alert delivery per donor for one of their requests
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.staff_request_alert_deliveries(p_request_id BIGINT)
RETURNS TABLE (
  donor_id BIGINT,
  channel TEXT,
  status TEXT,
  sent_at TIMESTAMPTZ,
  error_message TEXT,
  created_at TIMESTAMPTZ
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM public.blood_requests br
    JOIN public.hospital_staff hs ON hs.hospital_id = br.hospital_id
    WHERE br.id = p_request_id
      AND hs.auth_user_id = auth.uid()
      AND hs.is_active = TRUE
  ) THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT DISTINCT ON (nl.donor_id)
    nl.donor_id,
    nl.channel::TEXT,
    nl.status::TEXT,
    nl.sent_at,
    nl.error_message,
    nl.created_at
  FROM public.notification_logs nl
  WHERE nl.blood_request_id = p_request_id
    AND nl.type = 'emergency_alert'
    AND nl.donor_id IS NOT NULL
  ORDER BY nl.donor_id, nl.created_at DESC;
END;
$$;

-- ---------------------------------------------------------------------------
-- Staff: donor accepted but never came
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.staff_mark_response_no_show(p_response_id BIGINT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_hospital_id BIGINT;
  v_status TEXT;
  v_arrived TIMESTAMPTZ;
  v_donated TIMESTAMPTZ;
  v_no_show TIMESTAMPTZ;
BEGIN
  SELECT br.hospital_id, dr.status::TEXT, dr.arrived_at, dr.donated_at, dr.no_show_at
  INTO v_hospital_id, v_status, v_arrived, v_donated, v_no_show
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

  IF v_status <> 'accepted'
     OR v_arrived IS NOT NULL
     OR v_donated IS NOT NULL
     OR v_no_show IS NOT NULL THEN
    RAISE EXCEPTION 'CONFLICT' USING ERRCODE = 'P0001';
  END IF;

  PERFORM public.bypass_protected_columns();

  UPDATE public.donor_responses
  SET no_show_at = NOW()
  WHERE id = p_response_id;
END;
$$;

-- ---------------------------------------------------------------------------
-- Donor: "I'm on my way" after accepting
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.donor_mark_en_route(p_request_id BIGINT)
RETURNS TIMESTAMPTZ
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_response_id BIGINT;
  v_status TEXT;
  v_arrived TIMESTAMPTZ;
  v_donated TIMESTAMPTZ;
  v_en_route TIMESTAMPTZ;
  v_request_status blood_request_status_type;
  v_expires TIMESTAMPTZ;
  v_now TIMESTAMPTZ := NOW();
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'UNAUTHENTICATED' USING ERRCODE = '28000';
  END IF;

  SELECT dr.id, dr.status::TEXT, dr.arrived_at, dr.donated_at, dr.en_route_at,
         br.status, br.expires_at
  INTO v_response_id, v_status, v_arrived, v_donated, v_en_route,
       v_request_status, v_expires
  FROM public.donors d
  JOIN public.donor_responses dr ON dr.donor_id = d.id
  JOIN public.blood_requests br ON br.id = dr.blood_request_id
  WHERE d.auth_user_id = auth.uid()
    AND d.is_active = TRUE
    AND dr.blood_request_id = p_request_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  IF v_en_route IS NOT NULL THEN
    RETURN v_en_route;
  END IF;

  IF v_status <> 'accepted'
     OR v_arrived IS NOT NULL
     OR v_donated IS NOT NULL
     OR v_request_status NOT IN ('open', 'partially_fulfilled')
     OR v_expires <= v_now THEN
    RAISE EXCEPTION 'CONFLICT' USING ERRCODE = 'P0001';
  END IF;

  PERFORM public.bypass_protected_columns();

  UPDATE public.donor_responses
  SET en_route_at = v_now
  WHERE id = v_response_id;

  RETURN v_now;
END;
$$;

-- Donor request detail gains my_en_route_at (return type changes, so drop first).
DROP FUNCTION IF EXISTS public.donor_request_by_id(BIGINT);
CREATE FUNCTION public.donor_request_by_id(p_request_id BIGINT)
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
  created_at TIMESTAMPTZ,
  my_en_route_at TIMESTAMPTZ,
  my_arrived_at TIMESTAMPTZ,
  my_donated_at TIMESTAMPTZ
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
    br.created_at,
    dr.en_route_at,
    dr.arrived_at,
    dr.donated_at
  FROM public.donors d
  JOIN public.donor_responses dr ON dr.donor_id = d.id
  JOIN public.blood_requests br ON br.id = dr.blood_request_id
  JOIN public.hospitals h ON h.id = br.hospital_id
  JOIN public.blood_types bt ON bt.id = br.blood_type_id
  WHERE d.auth_user_id = auth.uid()
    AND d.is_active = TRUE
    AND br.id = p_request_id;
$$;

-- ---------------------------------------------------------------------------
-- Server only: accept/decline from a signed email link (no donor session).
-- The app verifies the link signature before calling this.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.donor_respond_via_link(
  p_donor_id BIGINT,
  p_request_id BIGINT,
  p_status TEXT
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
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

  SELECT d.is_available, d.next_eligible_date
  INTO v_available, v_eligible_date
  FROM public.donors d
  WHERE d.id = p_donor_id AND d.is_active = TRUE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  SELECT br.status, br.expires_at, dr.status, dr.id
  INTO v_request_status, v_expires, v_existing_status, v_response_id
  FROM public.donor_responses dr
  JOIN public.blood_requests br ON br.id = dr.blood_request_id
  WHERE dr.blood_request_id = p_request_id
    AND dr.donor_id = p_donor_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  -- Same answer twice (double click, link opened again) is not an error.
  IF v_existing_status::TEXT = p_status THEN
    RETURN p_status;
  END IF;

  IF v_request_status NOT IN ('open', 'partially_fulfilled')
     OR v_expires <= v_now THEN
    RAISE EXCEPTION 'CLOSED' USING ERRCODE = 'P0001';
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

  UPDATE public.donor_responses
  SET status = p_status::donor_response_status_type, responded_at = v_now
  WHERE id = v_response_id;

  RETURN p_status;
END;
$$;

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.staff_request_alert_deliveries(BIGINT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.staff_mark_response_no_show(BIGINT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.donor_mark_en_route(BIGINT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.donor_request_by_id(BIGINT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.donor_respond_via_link(BIGINT, BIGINT, TEXT) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.staff_request_alert_deliveries(BIGINT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.staff_mark_response_no_show(BIGINT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.donor_mark_en_route(BIGINT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.donor_request_by_id(BIGINT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.donor_respond_via_link(BIGINT, BIGINT, TEXT) TO service_role;
