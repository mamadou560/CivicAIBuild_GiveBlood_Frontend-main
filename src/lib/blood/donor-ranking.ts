import type { BloodType } from "@/lib/constants/blood-types";
import type { BloodTypeWithAny } from "@/lib/blood/compatibility";
import { isDonorCompatible } from "@/lib/blood/compatibility";
import { roundDistanceKm } from "@/lib/geo/haversine";

export const WAVE_RADIUS_KM: Record<1 | 2 | 3, number> = {
  1: 5,
  2: 15,
  3: Number.POSITIVE_INFINITY,
};

/** Shared Doc §8 — delay before this wave (from request create). */
export function waveDelayMs(
  urgency: "critical" | "urgent" | "routine",
  waveNumber: 2 | 3,
): number {
  const table = {
    critical: { 2: 15, 3: 30 },
    urgent: { 2: 30, 3: 60 },
    routine: { 2: 60, 3: 120 },
  } as const;
  return table[urgency][waveNumber] * 60_000;
}

export interface RankableDonor {
  id: number;
  blood_type: BloodType | "unknown";
  is_available: boolean;
  is_active: boolean;
  is_verified: boolean;
  next_eligible_date: string | null;
  total_donations: number;
  latitude: number | null;
  longitude: number | null;
  declined_recently?: boolean;
}

export interface RankedDonor extends RankableDonor {
  distance_km: number;
  rank: number;
}

function isEligibleToday(nextEligible: string | null, now = new Date()): boolean {
  if (nextEligible == null) return true;
  const raw = nextEligible.slice(0, 10);
  const today = now.toISOString().slice(0, 10);
  return raw <= today;
}

export function passesMatchFilters(
  donor: RankableDonor,
  requestBloodType: BloodTypeWithAny,
  now = new Date(),
): boolean {
  if (!donor.is_active) return false;
  if (!donor.is_available) return false;
  if (donor.declined_recently) return false;
  if (!isEligibleToday(donor.next_eligible_date, now)) return false;
  if (donor.blood_type === "unknown") return false;
  if (!isDonorCompatible(donor.blood_type, requestBloodType)) return false;
  return true;
}

export function compareRankedDonors(a: RankedDonor, b: RankedDonor): number {
  if (a.distance_km !== b.distance_km) return a.distance_km - b.distance_km;
  if (a.is_verified !== b.is_verified) return a.is_verified ? -1 : 1;
  if (a.total_donations !== b.total_donations) {
    return b.total_donations - a.total_donations;
  }
  return a.id - b.id;
}

export function rankDonorsForRequest(
  donors: RankableDonor[],
  requestBloodType: BloodTypeWithAny,
  hospitalLat: number,
  hospitalLon: number,
  radiusKm: number,
  distanceFn: (lat1: number, lon1: number, lat2: number, lon2: number) => number,
  now = new Date(),
): RankedDonor[] {
  const ranked: RankedDonor[] = [];

  for (const donor of donors) {
    if (!passesMatchFilters(donor, requestBloodType, now)) continue;
    if (donor.latitude == null || donor.longitude == null) continue;

    const distance_km = roundDistanceKm(
      distanceFn(hospitalLat, hospitalLon, donor.latitude, donor.longitude),
    );
    if (Number.isFinite(radiusKm) && distance_km > radiusKm) continue;

    ranked.push({ ...donor, distance_km, rank: 0 });
  }

  ranked.sort(compareRankedDonors);
  return ranked.map((d, index) => ({ ...d, rank: index + 1 }));
}

/** Sort existing staff response rows by distance → verified (display rank). */
export function sortResponsesByRank<
  T extends {
    distance_km: number | null;
    donor_is_verified: boolean;
    donor_id: number;
  },
>(rows: T[]): Array<T & { rank: number }> {
  const sorted = [...rows].sort((a, b) => {
    const da = a.distance_km ?? Number.POSITIVE_INFINITY;
    const db = b.distance_km ?? Number.POSITIVE_INFINITY;
    if (da !== db) return da - db;
    if (a.donor_is_verified !== b.donor_is_verified) {
      return a.donor_is_verified ? -1 : 1;
    }
    return a.donor_id - b.donor_id;
  });
  return sorted.map((row, index) => ({ ...row, rank: index + 1 }));
}
