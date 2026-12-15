import type { Session } from "@supabase/supabase-js";

import type { Donor } from "@/lib/api/donor";
import { findCity } from "@/lib/constants/cities";
import { getSession, isEmailConfirmed } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/client";

type BloodTypeCode =
  | "A+"
  | "A-"
  | "B+"
  | "B-"
  | "AB+"
  | "AB-"
  | "O+"
  | "O-"
  | "unknown";

export interface DonorRowWithType {
  id: number;
  auth_user_id: string | null;
  name: string;
  phone: string;
  blood_type_id: number;
  age: number;
  gender: "male" | "female";
  city: string;
  latitude: number | null;
  longitude: number | null;
  is_verified: boolean;
  is_available: boolean;
  notification_pref: "sms" | "whatsapp" | "both" | "email";
  last_donation_date: string | null;
  next_eligible_date: string | null;
  total_donations: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  blood_types: { code: string } | { code: string }[] | null;
}

export interface CreateDonorProfileInput {
  authUserId: string;
  name: string;
  email?: string | null;
  phone: string;
  bloodType: BloodTypeCode;
  age: number;
  gender: "male" | "female";
  city: string;
  latitude?: number | null;
  longitude?: number | null;
  notificationPref: "sms" | "whatsapp" | "both" | "email";
}

function isEligible(nextEligibleDate: string | null): boolean {
  if (!nextEligibleDate) return true;
  const today = new Date().toISOString().slice(0, 10);
  return nextEligibleDate <= today;
}

function bloodTypeCode(row: DonorRowWithType): BloodTypeCode {
  const rel = row.blood_types;
  const code = Array.isArray(rel) ? rel[0]?.code : rel?.code;
  return (code ?? "unknown") as BloodTypeCode;
}

export function mapDonorRow(row: DonorRowWithType): Donor {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    blood_type: bloodTypeCode(row),
    age: row.age,
    gender: row.gender,
    city: row.city,
    latitude: row.latitude !== null ? Number(row.latitude) : null,
    longitude: row.longitude !== null ? Number(row.longitude) : null,
    is_verified: row.is_verified,
    is_available: row.is_available,
    notification_pref: row.notification_pref,
    last_donation_date: row.last_donation_date,
    next_eligible_date: row.next_eligible_date,
    is_eligible: isEligible(row.next_eligible_date),
    total_donations: row.total_donations,
    created_at: row.created_at,
  };
}

export const DONOR_SELECT = `
  id, auth_user_id, name, phone, blood_type_id, age, gender, city,
  latitude, longitude, is_verified, is_available, notification_pref,
  last_donation_date, next_eligible_date, total_donations, is_active,
  created_at, updated_at, blood_types ( code )
`;

export async function fetchDonorForUser(userId: string): Promise<Donor | null> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("donors")
    .select(DONOR_SELECT)
    .eq("auth_user_id", userId)
    .eq("is_active", true)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;
  return mapDonorRow(data as DonorRowWithType);
}

export async function linkDonorByPhone(phone: string): Promise<number | null> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc("link_donor_by_phone", {
    p_phone: phone,
  });

  if (error) {
    if (error.code === "P0002") return null;
    throw error;
  }

  return typeof data === "number" ? data : null;
}

async function resolveBloodTypeId(code: BloodTypeCode): Promise<number> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("blood_types")
    .select("id")
    .eq("code", code)
    .single();

  if (error || !data) throw error ?? new Error(`Unknown blood type: ${code}`);
  return data.id;
}

export async function createDonorProfile(
  input: CreateDonorProfileInput,
): Promise<Donor> {
  const session = await getSession();
  if (
    !session?.user ||
    session.user.id !== input.authUserId ||
    !isEmailConfirmed(session)
  ) {
    const err = new Error("Email not confirmed") as Error & { code?: string };
    err.code = "EMAIL_NOT_CONFIRMED";
    throw err;
  }

  const existing = await fetchDonorForUser(input.authUserId);
  if (existing) return existing;

  const supabase = createClient();
  const bloodTypeId = await resolveBloodTypeId(input.bloodType);

  let latitude = input.latitude ?? null;
  let longitude = input.longitude ?? null;
  if (latitude === null || longitude === null) {
    const city = findCity(input.city);
    if (city) {
      latitude = city.latitude;
      longitude = city.longitude;
    }
  }

  const { data, error } = await supabase
    .from("donors")
    .insert({
      auth_user_id: input.authUserId,
      name: input.name.trim(),
      email: input.email?.trim().toLowerCase() || null,
      phone: input.phone,
      blood_type_id: bloodTypeId,
      age: input.age,
      gender: input.gender,
      city: input.city,
      latitude,
      longitude,
      notification_pref: input.notificationPref,
    })
    .select(DONOR_SELECT)
    .single();

  if (error) {
    const afterConflict = await fetchDonorForUser(input.authUserId);
    if (afterConflict) return afterConflict;
    throw error;
  }
  return mapDonorRow(data as DonorRowWithType);
}

export async function bootstrapDonorFromSession(
  session: Session,
): Promise<Donor | null> {
  const userId = session.user.id;
  const phone = phoneFromAuthSession(session);

  let donor = await fetchDonorForUser(userId);
  if (donor) return donor;

  if (phone) {
    await linkDonorByPhone(phone);
    donor = await fetchDonorForUser(userId);
  }

  return donor;
}

/** Phone on the Auth user, or skip-OTP email `dev+220…@giveblood.local`. */
function phoneFromAuthSession(session: Session): string | null {
  const raw = session.user.phone?.trim();
  if (raw) {
    const digits = raw.replace(/\D/g, "");
    if (digits.startsWith("220")) return `+${digits}`;
    if (digits.length === 7) return `+220${digits}`;
    return raw.startsWith("+") ? raw : `+${digits}`;
  }

  const email = session.user.email ?? "";
  const match = /^dev\+(\d+)@giveblood\.local$/i.exec(email);
  if (!match) return null;
  const digits = match[1];
  if (digits.startsWith("220")) return `+${digits}`;
  if (digits.length === 7) return `+220${digits}`;
  return null;
}
