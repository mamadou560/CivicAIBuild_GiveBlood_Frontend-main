-- Staff access for inventory dashboard + today's donation stats.

ALTER TABLE public.blood_inventory ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS blood_inventory_select_staff ON public.blood_inventory;
CREATE POLICY blood_inventory_select_staff ON public.blood_inventory
  FOR SELECT TO authenticated
  USING (hospital_id IN (SELECT public.staff_hospital_ids()));

DROP POLICY IF EXISTS blood_inventory_insert_staff ON public.blood_inventory;
CREATE POLICY blood_inventory_insert_staff ON public.blood_inventory
  FOR INSERT TO authenticated
  WITH CHECK (hospital_id IN (SELECT public.staff_hospital_ids()));

DROP POLICY IF EXISTS blood_inventory_update_staff ON public.blood_inventory;
CREATE POLICY blood_inventory_update_staff ON public.blood_inventory
  FOR UPDATE TO authenticated
  USING (hospital_id IN (SELECT public.staff_hospital_ids()))
  WITH CHECK (hospital_id IN (SELECT public.staff_hospital_ids()));

DROP POLICY IF EXISTS donations_select_staff_hospital ON public.donations;
CREATE POLICY donations_select_staff_hospital ON public.donations
  FOR SELECT TO authenticated
  USING (hospital_id IN (SELECT public.staff_hospital_ids()));
