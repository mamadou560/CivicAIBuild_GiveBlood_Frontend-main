-- Hospital settings: staff can update own profile + hospital contact/hours.

DROP POLICY IF EXISTS hospital_staff_update_own ON public.hospital_staff;
CREATE POLICY hospital_staff_update_own ON public.hospital_staff
  FOR UPDATE TO authenticated
  USING (auth_user_id = auth.uid() AND is_active = TRUE)
  WITH CHECK (auth_user_id = auth.uid() AND is_active = TRUE);

DROP POLICY IF EXISTS hospitals_update_own_staff ON public.hospitals;
CREATE POLICY hospitals_update_own_staff ON public.hospitals
  FOR UPDATE TO authenticated
  USING (id IN (SELECT public.staff_hospital_ids()))
  WITH CHECK (id IN (SELECT public.staff_hospital_ids()));
