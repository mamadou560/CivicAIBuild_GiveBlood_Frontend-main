-- Staff-facing RLS for hospital portal Phase 1 (login profile load).

ALTER TABLE public.hospital_staff ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS hospital_staff_select_own ON public.hospital_staff;
CREATE POLICY hospital_staff_select_own ON public.hospital_staff
  FOR SELECT TO authenticated
  USING (auth_user_id = auth.uid() AND is_active = TRUE);

-- Staff can read their own hospital row (in addition to public active hospitals).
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
