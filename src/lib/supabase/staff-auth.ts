import type { Session } from "@supabase/supabase-js";

import { createStaffClient } from "@/lib/supabase/staff-client";

export interface StaffHospital {
  id: number;
  name: string;
  city: string;
  operating_hours: string;
}

export interface StaffProfile {
  id: number;
  hospital_id: number;
  name: string;
  email: string;
  phone: string;
  role: "admin" | "staff";
  is_active: boolean;
  hospital: StaffHospital;
}

type HospitalJoin = {
  id: number;
  name: string;
  city: string;
  operating_hours: string;
};

type StaffRow = {
  id: number;
  hospital_id: number;
  name: string;
  email: string;
  phone: string;
  role: "admin" | "staff";
  is_active: boolean;
  hospitals: HospitalJoin | HospitalJoin[] | null;
};

const STAFF_SELECT = `
  id, hospital_id, name, email, phone, role, is_active,
  hospitals ( id, name, city, operating_hours )
`;

function mapStaffRow(row: StaffRow): StaffProfile {
  const hospital = Array.isArray(row.hospitals)
    ? row.hospitals[0]
    : row.hospitals;
  if (!hospital) throw new Error("Staff row missing hospital");

  return {
    id: row.id,
    hospital_id: row.hospital_id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    role: row.role,
    is_active: row.is_active,
    hospital: {
      id: hospital.id,
      name: hospital.name,
      city: hospital.city,
      operating_hours: hospital.operating_hours || "—",
    },
  };
}

export async function getStaffSession(): Promise<Session | null> {
  const supabase = createStaffClient();
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  return data.session;
}

export function onStaffAuthStateChange(
  callback: (event: string, session: Session | null) => void,
) {
  const supabase = createStaffClient();
  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange((event, session) => {
    callback(event, session);
  });
  return subscription;
}

export async function fetchStaffForUser(
  userId: string,
): Promise<StaffProfile | null> {
  const supabase = createStaffClient();
  const { data, error } = await supabase
    .from("hospital_staff")
    .select(STAFF_SELECT)
    .eq("auth_user_id", userId)
    .eq("is_active", true)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;
  return mapStaffRow(data as unknown as StaffRow);
}

export async function bootstrapStaffFromSession(
  session: Session,
): Promise<StaffProfile | null> {
  return fetchStaffForUser(session.user.id);
}

export async function signInStaffWithPassword(
  email: string,
  password: string,
): Promise<StaffProfile> {
  const supabase = createStaffClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });

  if (error) {
    const err = new Error(error.message) as Error & { code?: string };
    err.code = error.code;
    throw err;
  }

  if (!data.session?.user) {
    throw new Error("No session after staff login");
  }

  const profile = await fetchStaffForUser(data.session.user.id);
  if (!profile) {
    await supabase.auth.signOut();
    throw new Error("STAFF_PROFILE_MISSING");
  }

  return profile;
}

export async function signOutStaff(): Promise<void> {
  const supabase = createStaffClient();
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}
