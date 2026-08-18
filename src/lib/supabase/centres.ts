import type { Hospital } from "@/lib/api/donor";
import { createClient } from "@/lib/supabase/client";

type HospitalRow = {
  id: number;
  name: string;
  city: string;
  region: string;
  latitude: number;
  longitude: number;
  phone: string;
  operating_hours: string;
  is_active: boolean;
};

function mapHospitalRow(row: HospitalRow): Hospital {
  return {
    id: row.id,
    name: row.name,
    city: row.city,
    region: row.region,
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    phone: row.phone,
    operating_hours: row.operating_hours,
    is_active: row.is_active,
  };
}

const HOSPITAL_SELECT =
  "id, name, city, region, latitude, longitude, phone, operating_hours, is_active";

export async function fetchCentres(): Promise<Hospital[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("hospitals")
    .select(HOSPITAL_SELECT)
    .eq("is_active", true)
    .order("name");

  if (error) throw error;
  return (data ?? []).map((row) => mapHospitalRow(row as HospitalRow));
}
