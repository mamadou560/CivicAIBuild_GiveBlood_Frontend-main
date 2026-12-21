import type { BloodTypeOrUnknown } from "@/lib/constants/blood-types";
import { ApiError } from "@/lib/api/errors";
import { createStaffClient } from "@/lib/supabase/staff-client";
import {
  displayStatusFromRow,
  type DonorResponseDisplayStatus,
} from "@/lib/supabase/staff-responses";

export type ScheduleBucket = "expected" | "on_site" | "completed";

export interface StaffScheduleItem {
  response_id: number;
  blood_request_id: number;
  donor_name: string;
  donor_blood_type: BloodTypeOrUnknown;
  donor_is_verified: boolean;
  display_status: DonorResponseDisplayStatus;
  bucket: ScheduleBucket;
  responded_at: string | null;
  arrived_at: string | null;
  donated_at: string | null;
  request_urgency: "critical" | "urgent" | "routine";
  request_blood_type: BloodTypeOrUnknown | "any";
  request_units_needed: number;
}

type DonorJoin = {
  id: number;
  name: string;
  is_verified: boolean;
  blood_types: { code: string } | { code: string }[] | null;
};

type RequestJoin = {
  id: number;
  hospital_id: number;
  urgency: "critical" | "urgent" | "routine";
  units_needed: number;
  blood_types: { code: string } | { code: string }[] | null;
};

type ScheduleRow = {
  id: number;
  blood_request_id: number;
  status: "accepted" | "declined" | "no_response";
  responded_at: string | null;
  en_route_at: string | null;
  no_show_at: string | null;
  arrived_at: string | null;
  donated_at: string | null;
  donors: DonorJoin | DonorJoin[] | null;
  blood_requests: RequestJoin | RequestJoin[] | null;
};

function nestedOne<T>(rel: T | T[] | null): T | null {
  if (!rel) return null;
  return Array.isArray(rel) ? (rel[0] ?? null) : rel;
}

function nestedCode(
  rel: { code: string } | { code: string }[] | null,
): string {
  if (!rel) return "unknown";
  const code = Array.isArray(rel) ? rel[0]?.code : rel.code;
  return code ?? "unknown";
}

function startOfLocalDayIso(): string {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return start.toISOString();
}

function bucketFor(
  display: DonorResponseDisplayStatus,
  donatedAt: string | null,
  since: string,
): ScheduleBucket | null {
  if (display === "accepted" || display === "en_route") return "expected";
  if (display === "arrived") return "on_site";
  if (display === "donated" && donatedAt && donatedAt >= since) {
    return "completed";
  }
  return null;
}

/**
 * Today's operational schedule for a hospital:
 * expected (accepted), on site (arrived), completed (donated today).
 */
export async function listStaffScheduleToday(
  hospitalId: number,
): Promise<StaffScheduleItem[]> {
  const supabase = createStaffClient();
  const since = startOfLocalDayIso();

  const { data, error } = await supabase
    .from("donor_responses")
    .select(
      `
      id, blood_request_id, status, responded_at, en_route_at, no_show_at,
      arrived_at, donated_at,
      donors (
        id, name, is_verified,
        blood_types ( code )
      ),
      blood_requests!inner (
        id, hospital_id, urgency, units_needed,
        blood_types ( code )
      )
    `,
    )
    .eq("blood_requests.hospital_id", hospitalId)
    .or(
      `status.eq.accepted,arrived_at.not.is.null,donated_at.gte.${since}`,
    )
    .order("responded_at", { ascending: false, nullsFirst: false });

  if (error) {
    throw new ApiError(error.code === "42501" ? 403 : 500, {
      code: error.code === "42501" ? "FORBIDDEN" : "SERVER_ERROR",
      message: error.message,
    });
  }

  const items: StaffScheduleItem[] = [];

  for (const raw of (data ?? []) as unknown as ScheduleRow[]) {
    const donor = nestedOne(raw.donors);
    const request = nestedOne(raw.blood_requests);
    if (!donor || !request) continue;

    const display = displayStatusFromRow(raw);
    const bucket = bucketFor(display, raw.donated_at, since);
    if (!bucket) continue;

    const requestCode = nestedCode(request.blood_types);

    items.push({
      response_id: raw.id,
      blood_request_id: raw.blood_request_id,
      donor_name: donor.name,
      donor_blood_type: nestedCode(donor.blood_types) as BloodTypeOrUnknown,
      donor_is_verified: donor.is_verified,
      display_status: display,
      bucket,
      responded_at: raw.responded_at,
      arrived_at: raw.arrived_at,
      donated_at: raw.donated_at,
      request_urgency: request.urgency,
      request_blood_type: (requestCode === "any"
        ? "any"
        : requestCode) as BloodTypeOrUnknown | "any",
      request_units_needed: request.units_needed,
    });
  }

  const order: Record<ScheduleBucket, number> = {
    on_site: 0,
    expected: 1,
    completed: 2,
  };

  items.sort((a, b) => {
    const bucketDiff = order[a.bucket] - order[b.bucket];
    if (bucketDiff !== 0) return bucketDiff;
    const aTime = a.arrived_at ?? a.responded_at ?? "";
    const bTime = b.arrived_at ?? b.responded_at ?? "";
    return bTime.localeCompare(aTime);
  });

  return items;
}
