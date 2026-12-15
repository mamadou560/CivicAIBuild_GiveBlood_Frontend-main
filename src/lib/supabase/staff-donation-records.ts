import { ApiError } from "@/lib/api/errors";
import { rangeStartIso } from "@/lib/reports/date-range";
import { createStaffClient } from "@/lib/supabase/staff-client";

export interface DonationRecordRow {
  id: number;
  donatedAt: string;
  bloodType: string;
  requestId: number | null;
  donorName: string | null;
  donorVerified: boolean | null;
}

type Row = {
  id: number;
  donated_at: string;
  blood_request_id: number | null;
  blood_types: { code: string } | { code: string }[] | null;
  donors:
    | { name: string; is_verified: boolean }
    | { name: string; is_verified: boolean }[]
    | null;
};

function one<T>(rel: T | T[] | null): T | null {
  if (!rel) return null;
  return Array.isArray(rel) ? (rel[0] ?? null) : rel;
}

/** Completed donations at the hospital, newest first. `days` null = all time. */
export async function listHospitalDonationRecords(
  hospitalId: number,
  days: number | null,
): Promise<DonationRecordRow[]> {
  const supabase = createStaffClient();
  let query = supabase
    .from("donations")
    .select(
      "id, donated_at, blood_request_id, blood_types ( code ), donors ( name, is_verified )",
    )
    .eq("hospital_id", hospitalId)
    .order("donated_at", { ascending: false })
    .limit(2000);
  if (days != null) query = query.gte("donated_at", rangeStartIso(days));

  const { data, error } = await query;
  if (error) {
    throw new ApiError(error.code === "42501" ? 403 : 500, {
      code: error.code === "42501" ? "FORBIDDEN" : "SERVER_ERROR",
      message: error.message,
    });
  }

  return ((data ?? []) as unknown as Row[]).map((r) => {
    const donor = one(r.donors);
    return {
      id: r.id,
      donatedAt: r.donated_at,
      bloodType: one(r.blood_types)?.code ?? "unknown",
      requestId: r.blood_request_id,
      donorName: donor?.name ?? null,
      donorVerified: donor?.is_verified ?? null,
    };
  });
}
