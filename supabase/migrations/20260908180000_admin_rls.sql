-- Platform admin (MoH) access: RLS on public.admins was enabled with no
-- policies (deny all). Authenticated admins need to read their own row and
-- see national donors / hospitals / requests / inventory. Writes stay on
-- super_admin RPCs. Do not re-run older migrations.

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.is_platform_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admins
    WHERE auth_user_id = auth.uid() AND is_active = TRUE
  );
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admins
    WHERE auth_user_id = auth.uid()
      AND is_active = TRUE
      AND role = 'super_admin'
  );
$$;

REVOKE ALL ON FUNCTION public.is_platform_admin() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_super_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_platform_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_super_admin() TO authenticated;

-- ---------------------------------------------------------------------------
-- admins: own active row (login profile)
-- ---------------------------------------------------------------------------

DROP POLICY IF EXISTS admins_select_own ON public.admins;
CREATE POLICY admins_select_own ON public.admins
  FOR SELECT TO authenticated
  USING (auth_user_id = auth.uid() AND is_active = TRUE);

-- ---------------------------------------------------------------------------
-- National read for platform admins
-- ---------------------------------------------------------------------------

DROP POLICY IF EXISTS hospitals_select_platform_admin ON public.hospitals;
CREATE POLICY hospitals_select_platform_admin ON public.hospitals
  FOR SELECT TO authenticated
  USING (public.is_platform_admin());

DROP POLICY IF EXISTS hospital_staff_select_platform_admin ON public.hospital_staff;
CREATE POLICY hospital_staff_select_platform_admin ON public.hospital_staff
  FOR SELECT TO authenticated
  USING (public.is_platform_admin());

DROP POLICY IF EXISTS donors_select_platform_admin ON public.donors;
CREATE POLICY donors_select_platform_admin ON public.donors
  FOR SELECT TO authenticated
  USING (public.is_platform_admin());

DROP POLICY IF EXISTS blood_requests_select_platform_admin ON public.blood_requests;
CREATE POLICY blood_requests_select_platform_admin ON public.blood_requests
  FOR SELECT TO authenticated
  USING (public.is_platform_admin());

DROP POLICY IF EXISTS donor_responses_select_platform_admin ON public.donor_responses;
CREATE POLICY donor_responses_select_platform_admin ON public.donor_responses
  FOR SELECT TO authenticated
  USING (public.is_platform_admin());

DROP POLICY IF EXISTS donations_select_platform_admin ON public.donations;
CREATE POLICY donations_select_platform_admin ON public.donations
  FOR SELECT TO authenticated
  USING (public.is_platform_admin());

DROP POLICY IF EXISTS blood_inventory_select_platform_admin ON public.blood_inventory;
CREATE POLICY blood_inventory_select_platform_admin ON public.blood_inventory
  FOR SELECT TO authenticated
  USING (public.is_platform_admin());

-- ---------------------------------------------------------------------------
-- Dashboard aggregates (national)
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.admin_stats_overview()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  result JSONB;
BEGIN
  IF NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  SELECT jsonb_build_object(
    'total_donors', (SELECT COUNT(*)::int FROM public.donors),
    'verified_donors', (SELECT COUNT(*)::int FROM public.donors WHERE is_verified = TRUE),
    'active_requests', (
      SELECT COUNT(*)::int
      FROM public.blood_requests
      WHERE status IN ('open', 'partially_fulfilled')
    ),
    'donations_this_month', (
      SELECT COUNT(*)::int
      FROM public.donations
      WHERE donated_at >= date_trunc('month', timezone('utc', NOW()))
    ),
    'avg_response_time_minutes', (
      SELECT ROUND(AVG(EXTRACT(EPOCH FROM (dr.responded_at - br.created_at)) / 60))::int
      FROM public.donor_responses dr
      INNER JOIN public.blood_requests br ON br.id = dr.blood_request_id
      WHERE dr.responded_at IS NOT NULL
    ),
    'donors_by_blood_type', (
      SELECT COALESCE(
        jsonb_agg(
          jsonb_build_object('blood_type', bt.code, 'count', grouped.cnt)
          ORDER BY grouped.cnt DESC, bt.sort_order
        ),
        '[]'::jsonb
      )
      FROM (
        SELECT blood_type_id, COUNT(*)::int AS cnt
        FROM public.donors
        GROUP BY blood_type_id
      ) grouped
      INNER JOIN public.blood_types bt ON bt.id = grouped.blood_type_id
      WHERE bt.code NOT IN ('any')
    ),
    'donors_by_city', (
      SELECT COALESCE(
        jsonb_agg(
          jsonb_build_object('city', grouped.city, 'count', grouped.cnt)
          ORDER BY grouped.cnt DESC, grouped.city
        ),
        '[]'::jsonb
      )
      FROM (
        SELECT city, COUNT(*)::int AS cnt
        FROM public.donors
        GROUP BY city
      ) grouped
    ),
    'fulfillment_rate', (
      SELECT jsonb_build_object(
        'fulfilled', COUNT(*) FILTER (WHERE status = 'fulfilled'),
        'expired', COUNT(*) FILTER (WHERE status = 'expired'),
        'cancelled', COUNT(*) FILTER (WHERE status = 'cancelled'),
        'total', COUNT(*)
      )
      FROM public.blood_requests
    )
  ) INTO result;

  RETURN result;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_stats_overview() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_stats_overview() TO authenticated;

-- ---------------------------------------------------------------------------
-- Super-admin writes
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.admin_set_donor_active(
  p_donor_id BIGINT,
  p_is_active BOOLEAN
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  UPDATE public.donors
  SET is_active = p_is_active, updated_at = NOW()
  WHERE id = p_donor_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_cancel_blood_request(p_request_id BIGINT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  UPDATE public.blood_requests
  SET status = 'cancelled', updated_at = NOW()
  WHERE id = p_request_id AND status = 'open';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  UPDATE public.alert_waves
  SET status = 'cancelled'
  WHERE blood_request_id = p_request_id AND status = 'pending';
END;
$$;

REVOKE ALL ON FUNCTION public.admin_set_donor_active(BIGINT, BOOLEAN) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_cancel_blood_request(BIGINT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_set_donor_active(BIGINT, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_cancel_blood_request(BIGINT) TO authenticated;
