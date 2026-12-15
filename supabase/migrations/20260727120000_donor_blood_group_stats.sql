-- Aggregate active-donor blood group counts for the donor dashboard.
-- SECURITY DEFINER so RLS on donors does not block community stats; returns no PII.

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
