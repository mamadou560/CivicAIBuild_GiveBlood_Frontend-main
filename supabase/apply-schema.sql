-- GiveBlood initial schema for Supabase (Postgres)
-- Mirrors Shared Domain Doc Â§6 + blood_types lookup table

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------

CREATE TYPE gender_type AS ENUM ('male', 'female');
CREATE TYPE notification_pref_type AS ENUM ('sms', 'whatsapp', 'both', 'email');
CREATE TYPE staff_role_type AS ENUM ('admin', 'staff');
CREATE TYPE admin_role_type AS ENUM ('super_admin', 'moh_viewer');
CREATE TYPE urgency_type AS ENUM ('critical', 'urgent', 'routine');
CREATE TYPE blood_request_status_type AS ENUM (
  'open', 'partially_fulfilled', 'fulfilled', 'cancelled', 'expired'
);
CREATE TYPE donor_response_status_type AS ENUM ('accepted', 'declined', 'no_response');
CREATE TYPE notification_channel_type AS ENUM ('sms', 'whatsapp', 'push', 'email');
CREATE TYPE notification_type AS ENUM (
  'emergency_alert', 'response_confirm', 'request_update',
  'donation_confirm', 'eligibility_reminder', 'welcome', 'otp'
);
CREATE TYPE notification_status_type AS ENUM ('queued', 'sent', 'delivered', 'failed');
CREATE TYPE alert_wave_status_type AS ENUM ('pending', 'dispatched', 'cancelled');

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- Lookup: blood types (donors belongTo one)
-- ---------------------------------------------------------------------------

CREATE TABLE public.blood_types (
  id SMALLSERIAL PRIMARY KEY,
  code VARCHAR(10) NOT NULL UNIQUE,
  label VARCHAR(50) NOT NULL,
  sort_order SMALLINT NOT NULL DEFAULT 0
);

INSERT INTO public.blood_types (code, label, sort_order) VALUES
  ('A+', 'A positive', 1),
  ('A-', 'A negative', 2),
  ('B+', 'B positive', 3),
  ('B-', 'B negative', 4),
  ('AB+', 'AB positive', 5),
  ('AB-', 'AB negative', 6),
  ('O+', 'O positive', 7),
  ('O-', 'O negative', 8),
  ('unknown', 'Unknown', 9),
  ('any', 'Any type', 10);

-- ---------------------------------------------------------------------------
-- Core tables
-- ---------------------------------------------------------------------------

CREATE TABLE public.hospitals (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  city VARCHAR(100) NOT NULL,
  region VARCHAR(100) NOT NULL,
  latitude NUMERIC(10, 8) NOT NULL,
  longitude NUMERIC(11, 8) NOT NULL,
  phone VARCHAR(20) NOT NULL,
  operating_hours VARCHAR(100) NOT NULL DEFAULT '24/7',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER hospitals_set_updated_at
  BEFORE UPDATE ON public.hospitals
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.donors (
  id BIGSERIAL PRIMARY KEY,
  auth_user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255),
  phone VARCHAR(20) NOT NULL UNIQUE,
  blood_type_id SMALLINT NOT NULL REFERENCES public.blood_types(id),
  age INT NOT NULL CHECK (age >= 18 AND age <= 65),
  gender gender_type NOT NULL,
  city VARCHAR(100) NOT NULL,
  latitude NUMERIC(10, 8),
  longitude NUMERIC(11, 8),
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  notification_pref notification_pref_type NOT NULL DEFAULT 'email',
  last_donation_date DATE,
  next_eligible_date DATE,
  total_donations INT NOT NULL DEFAULT 0 CHECK (total_donations >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_donors_blood_type_id ON public.donors(blood_type_id);
CREATE INDEX idx_donors_auth_user_id ON public.donors(auth_user_id);
CREATE UNIQUE INDEX idx_donors_email_unique
  ON public.donors (lower(email))
  WHERE email IS NOT NULL;

CREATE TRIGGER donors_set_updated_at
  BEFORE UPDATE ON public.donors
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.hospital_staff (
  id BIGSERIAL PRIMARY KEY,
  auth_user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  hospital_id BIGINT NOT NULL REFERENCES public.hospitals(id),
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  phone VARCHAR(20) NOT NULL,
  role staff_role_type NOT NULL DEFAULT 'staff',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER hospital_staff_set_updated_at
  BEFORE UPDATE ON public.hospital_staff
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.admins (
  id BIGSERIAL PRIMARY KEY,
  auth_user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  role admin_role_type NOT NULL DEFAULT 'super_admin',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER admins_set_updated_at
  BEFORE UPDATE ON public.admins
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.blood_requests (
  id BIGSERIAL PRIMARY KEY,
  hospital_id BIGINT NOT NULL REFERENCES public.hospitals(id),
  staff_id BIGINT NOT NULL REFERENCES public.hospital_staff(id),
  blood_type_id SMALLINT NOT NULL REFERENCES public.blood_types(id),
  units_needed INT NOT NULL CHECK (units_needed >= 1),
  units_fulfilled INT NOT NULL DEFAULT 0 CHECK (units_fulfilled >= 0),
  urgency urgency_type NOT NULL,
  status blood_request_status_type NOT NULL DEFAULT 'open',
  patient_notes TEXT,
  contact_name VARCHAR(255) NOT NULL,
  contact_phone VARCHAR(20) NOT NULL,
  current_wave INT NOT NULL DEFAULT 1,
  wave_1_sent_at TIMESTAMPTZ,
  wave_2_sent_at TIMESTAMPTZ,
  wave_3_sent_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_blood_requests_hospital_id ON public.blood_requests(hospital_id);
CREATE INDEX idx_blood_requests_status ON public.blood_requests(status);

CREATE TRIGGER blood_requests_set_updated_at
  BEFORE UPDATE ON public.blood_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.donor_responses (
  id BIGSERIAL PRIMARY KEY,
  blood_request_id BIGINT NOT NULL REFERENCES public.blood_requests(id),
  donor_id BIGINT NOT NULL REFERENCES public.donors(id),
  status donor_response_status_type NOT NULL DEFAULT 'no_response',
  responded_at TIMESTAMPTZ,
  arrived_at TIMESTAMPTZ,
  donated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (blood_request_id, donor_id)
);

CREATE TABLE public.blood_inventory (
  id BIGSERIAL PRIMARY KEY,
  hospital_id BIGINT NOT NULL REFERENCES public.hospitals(id),
  blood_type_id SMALLINT NOT NULL REFERENCES public.blood_types(id),
  units_available INT NOT NULL DEFAULT 0 CHECK (units_available >= 0),
  threshold_low INT NOT NULL DEFAULT 3,
  threshold_critical INT NOT NULL DEFAULT 1,
  updated_by BIGINT REFERENCES public.hospital_staff(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (hospital_id, blood_type_id)
);

CREATE TABLE public.notification_logs (
  id BIGSERIAL PRIMARY KEY,
  donor_id BIGINT REFERENCES public.donors(id),
  blood_request_id BIGINT REFERENCES public.blood_requests(id),
  channel notification_channel_type NOT NULL,
  type notification_type NOT NULL,
  recipient_phone VARCHAR(20),
  recipient_email VARCHAR(255),
  message_body TEXT NOT NULL,
  status notification_status_type NOT NULL DEFAULT 'queued',
  provider_message_id VARCHAR(255),
  sent_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.alert_waves (
  id BIGSERIAL PRIMARY KEY,
  blood_request_id BIGINT NOT NULL REFERENCES public.blood_requests(id),
  wave_number INT NOT NULL,
  radius_km INT NOT NULL,
  donors_alerted INT NOT NULL DEFAULT 0,
  status alert_wave_status_type NOT NULL DEFAULT 'pending',
  scheduled_at TIMESTAMPTZ NOT NULL,
  dispatched_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.donations (
  id BIGSERIAL PRIMARY KEY,
  donor_id BIGINT NOT NULL REFERENCES public.donors(id),
  hospital_id BIGINT NOT NULL REFERENCES public.hospitals(id),
  blood_request_id BIGINT REFERENCES public.blood_requests(id),
  blood_type_id SMALLINT NOT NULL REFERENCES public.blood_types(id),
  donated_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- Row Level Security (donor-facing tables)
-- ---------------------------------------------------------------------------

ALTER TABLE public.donors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.donor_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.donations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blood_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hospitals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blood_types ENABLE ROW LEVEL SECURITY;

-- Public read for reference data
CREATE POLICY blood_types_select_all ON public.blood_types
  FOR SELECT TO authenticated, anon USING (TRUE);

CREATE POLICY hospitals_select_active ON public.hospitals
  FOR SELECT TO authenticated, anon USING (is_active = TRUE);

-- Donors: own profile only
CREATE POLICY donors_select_own ON public.donors
  FOR SELECT TO authenticated
  USING (auth_user_id = auth.uid());

CREATE POLICY donors_update_own ON public.donors
  FOR UPDATE TO authenticated
  USING (auth_user_id = auth.uid())
  WITH CHECK (auth_user_id = auth.uid());

CREATE POLICY donors_insert_own ON public.donors
  FOR INSERT TO authenticated
  WITH CHECK (auth_user_id = auth.uid());

-- Open blood requests visible to authenticated donors
CREATE POLICY blood_requests_select_open ON public.blood_requests
  FOR SELECT TO authenticated
  USING (status IN ('open', 'partially_fulfilled') AND expires_at > NOW());

-- Donor responses: own rows only
CREATE POLICY donor_responses_select_own ON public.donor_responses
  FOR SELECT TO authenticated
  USING (
    donor_id IN (SELECT id FROM public.donors WHERE auth_user_id = auth.uid())
  );

CREATE POLICY donor_responses_update_own ON public.donor_responses
  FOR UPDATE TO authenticated
  USING (
    donor_id IN (SELECT id FROM public.donors WHERE auth_user_id = auth.uid())
  );

CREATE POLICY donor_responses_insert_own ON public.donor_responses
  FOR INSERT TO authenticated
  WITH CHECK (
    donor_id IN (SELECT id FROM public.donors WHERE auth_user_id = auth.uid())
  );

-- Donation history: own rows only
CREATE POLICY donations_select_own ON public.donations
  FOR SELECT TO authenticated
  USING (
    donor_id IN (SELECT id FROM public.donors WHERE auth_user_id = auth.uid())
  );

-- Staff/admin tables: no client policies yet â€” use service role or Edge Functions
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

-- Aggregate active-donor blood group counts for the donor dashboard (no PII).
CREATE OR REPLACE FUNCTION public.donor_blood_group_stats()
RETURNS TABLE (
  code text,
  donor_count bigint,
  percent numeric
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH clinical AS (
    SELECT
      bt.code,
      bt.sort_order,
      COUNT(d.id)::bigint AS donor_count
    FROM public.blood_types bt
    LEFT JOIN public.donors d
      ON d.blood_type_id = bt.id
      AND d.is_active = TRUE
    WHERE bt.code IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')
    GROUP BY bt.code, bt.sort_order
  ),
  totals AS (
    SELECT COALESCE(SUM(donor_count), 0)::bigint AS total FROM clinical
  )
  SELECT
    c.code,
    c.donor_count,
    CASE
      WHEN t.total = 0 THEN 0
      ELSE ROUND((c.donor_count::numeric / t.total::numeric) * 100, 1)
    END AS percent
  FROM clinical c
  CROSS JOIN totals t
  ORDER BY c.sort_order;
$$;

REVOKE ALL ON FUNCTION public.donor_blood_group_stats() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.donor_blood_group_stats() TO authenticated;

-- Staff-facing RLS for hospital portal Phase 1
ALTER TABLE public.hospital_staff ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS hospital_staff_select_own ON public.hospital_staff;
CREATE POLICY hospital_staff_select_own ON public.hospital_staff
  FOR SELECT TO authenticated
  USING (auth_user_id = auth.uid() AND is_active = TRUE);

DROP POLICY IF EXISTS hospitals_select_own_staff ON public.hospitals;
CREATE POLICY hospitals_select_own_staff ON public.hospitals
  FOR SELECT TO authenticated
  USING (
    id IN (
      SELECT hospital_id
      FROM public.hospital_staff
      WHERE auth_user_id = auth.uid() AND is_active = TRUE
    )
  );
