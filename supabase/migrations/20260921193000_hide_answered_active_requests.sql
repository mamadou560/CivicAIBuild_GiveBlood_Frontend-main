-- Dashboard lists only Blood Requests the donor has not answered yet.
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
