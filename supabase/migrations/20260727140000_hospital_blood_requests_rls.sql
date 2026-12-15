-- Staff-facing RLS for posting and tracking Blood Requests (hospital portal Phase 2).

-- Staff can read all requests for their hospital (any status).
DROP POLICY IF EXISTS blood_requests_select_staff_hospital ON public.blood_requests;
CREATE POLICY blood_requests_select_staff_hospital ON public.blood_requests
  FOR SELECT TO authenticated
  USING (
    hospital_id IN (
      SELECT hospital_id
      FROM public.hospital_staff
      WHERE auth_user_id = auth.uid() AND is_active = TRUE
    )
  );

-- Staff can insert requests for their own hospital, attributed to themselves.
DROP POLICY IF EXISTS blood_requests_insert_staff ON public.blood_requests;
CREATE POLICY blood_requests_insert_staff ON public.blood_requests
  FOR INSERT TO authenticated
  WITH CHECK (
    staff_id IN (
      SELECT id
      FROM public.hospital_staff
      WHERE auth_user_id = auth.uid() AND is_active = TRUE
    )
    AND hospital_id IN (
      SELECT hospital_id
      FROM public.hospital_staff
      WHERE auth_user_id = auth.uid() AND is_active = TRUE
    )
  );
