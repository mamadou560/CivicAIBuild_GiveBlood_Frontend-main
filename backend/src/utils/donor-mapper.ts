import type { DonorRow, ApiDonor } from "../types/domain.js";

function isEligible(nextEligibleDate: string | null): boolean {
  if (!nextEligibleDate) return true;
  const today = new Date().toISOString().slice(0, 10);
  return nextEligibleDate <= today;
}

export function toApiDonor(row: DonorRow): ApiDonor {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    blood_type: row.blood_type,
    age: row.age,
    gender: row.gender,
    city: row.city,
    latitude: row.latitude !== null ? Number(row.latitude) : null,
    longitude: row.longitude !== null ? Number(row.longitude) : null,
    is_verified: Boolean(row.is_verified),
    is_available: Boolean(row.is_available),
    notification_pref: row.notification_pref,
    last_donation_date: row.last_donation_date,
    next_eligible_date: row.next_eligible_date,
    is_eligible: isEligible(row.next_eligible_date),
    total_donations: row.total_donations,
    created_at: new Date(row.created_at).toISOString(),
  };
}
