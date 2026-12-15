-- Allow hospital staff to read Donor Responses for requests at their hospital
-- (needed for request list response counts + Phase 3 tracking).

DROP POLICY IF EXISTS donor_responses_select_staff_hospital ON public.donor_responses;
CREATE POLICY donor_responses_select_staff_hospital ON public.donor_responses
  FOR SELECT TO authenticated
  USING (
    blood_request_id IN (
      SELECT br.id
      FROM public.blood_requests br
      WHERE br.hospital_id IN (
        SELECT hospital_id
        FROM public.hospital_staff
        WHERE auth_user_id = auth.uid() AND is_active = TRUE
      )
    )
  );
