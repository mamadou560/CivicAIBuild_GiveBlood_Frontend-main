import type { BloodTypeOrUnknown } from "@/lib/constants/blood-types";
import { ApiError } from "@/lib/api/errors";
import { sortResponsesByRank } from "@/lib/blood/donor-ranking";
import { haversineKm, roundDistanceKm } from "@/lib/geo/haversine";
import { createStaffClient } from "@/lib/supabase/staff-client";

export type DonorResponseBaseStatus =
  | "accepted"
  | "declined"
  | "no_response";

export type DonorResponseDisplayStatus =
  | DonorResponseBaseStatus
  | "en_route"
  | "no_show"
  | "arrived"
  | "donated";

export interface StaffDonorResponse {
  id: number;
  blood_request_id: number;
  donor_id: number;
  status: DonorResponseBaseStatus;
  display_status: DonorResponseDisplayStatus;
  responded_at: string | null;
  en_route_at: string | null;
  no_show_at: string | null;
  arrived_at: string | null;
  donated_at: string | null;
  donor_name: string;
  donor_blood_type: BloodTypeOrUnknown;
  donor_is_verified: boolean;
  distance_km: number | null;
  eta_minutes: number | null;
  rank: number;
}

type DonorJoin = {
  id: number;
  name: string;
  is_verified: boolean;
  latitude: number | null;
  longitude: number | null;
  blood_types: { code: string } | { code: string }[] | null;
};

type ResponseRow = {
  id: number;
  blood_request_id: number;
  donor_id: number;
  status: DonorResponseBaseStatus;
  responded_at: string | null;
  en_route_at: string | null;
  no_show_at: string | null;
  arrived_at: string | null;
  donated_at: string | null;
  donors: DonorJoin | DonorJoin[] | null;
};

const RESPONSE_SELECT = `
  id, blood_request_id, donor_id, status, responded_at, en_route_at, no_show_at, arrived_at, donated_at,
  donors (
    id, name, is_verified, latitude, longitude,
    blood_types ( code )
  )
`;

function nestedDonor(rel: ResponseRow["donors"]): DonorJoin | null {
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

export function displayStatusFromRow(row: {
  status: DonorResponseBaseStatus;
  en_route_at?: string | null;
  no_show_at?: string | null;
  arrived_at: string | null;
  donated_at: string | null;
}): DonorResponseDisplayStatus {
  if (row.donated_at) return "donated";
  if (row.arrived_at) return "arrived";
  if (row.status === "accepted" && row.no_show_at) return "no_show";
  if (row.status === "accepted" && row.en_route_at) return "en_route";
  return row.status;
}

/** ETA minutes = distance_km / 20 km/h, rounded to nearest 5. */
export function etaMinutesFromDistance(distanceKm: number): number {
  const minutes = (distanceKm / 20) * 60;
  return Math.max(5, Math.round(minutes / 5) * 5);
}

function mapResponse(
  row: ResponseRow,
  hospitalLat: number | null,
  hospitalLon: number | null,
): StaffDonorResponse {
  const donor = nestedDonor(row.donors);
  if (!donor) {
    throw new Error(`Donor response ${row.id} missing donor`);
  }

  let distanceKm: number | null = null;
  let eta: number | null = null;
  if (
    hospitalLat != null &&
    hospitalLon != null &&
    donor.latitude != null &&
    donor.longitude != null
  ) {
    distanceKm = roundDistanceKm(
      haversineKm(
        hospitalLat,
        hospitalLon,
        Number(donor.latitude),
        Number(donor.longitude),
      ),
    );
    const shown = displayStatusFromRow(row);
    if (shown === "accepted" || shown === "en_route") {
      eta = etaMinutesFromDistance(distanceKm);
    }
  }

  return {
    id: row.id,
    blood_request_id: row.blood_request_id,
    donor_id: row.donor_id,
    status: row.status,
    display_status: displayStatusFromRow(row),
    responded_at: row.responded_at,
    en_route_at: row.en_route_at,
    no_show_at: row.no_show_at,
    arrived_at: row.arrived_at,
    donated_at: row.donated_at,
    donor_name: donor.name,
    donor_blood_type: nestedCode(donor.blood_types) as BloodTypeOrUnknown,
    donor_is_verified: donor.is_verified,
    distance_km: distanceKm,
    eta_minutes: eta,
    rank: 0,
  };
}

export async function fetchHospitalCoords(
  hospitalId: number,
): Promise<{ latitude: number; longitude: number } | null> {
  const supabase = createStaffClient();
  const { data, error } = await supabase
    .from("hospitals")
    .select("latitude, longitude")
    .eq("id", hospitalId)
    .maybeSingle();

  if (error) {
    throw new ApiError(500, { code: "SERVER_ERROR", message: error.message });
  }
  if (!data) return null;
  return {
    latitude: Number(data.latitude),
    longitude: Number(data.longitude),
  };
}

export async function listStaffDonorResponses(
  requestId: number,
  hospitalLat: number | null,
  hospitalLon: number | null,
): Promise<StaffDonorResponse[]> {
  const supabase = createStaffClient();
  const { data, error } = await supabase
    .from("donor_responses")
    .select(RESPONSE_SELECT)
    .eq("blood_request_id", requestId)
    .order("responded_at", { ascending: false, nullsFirst: false });

  if (error) {
    throw new ApiError(error.code === "42501" ? 403 : 500, {
      code: error.code === "42501" ? "FORBIDDEN" : "SERVER_ERROR",
      message: error.message,
    });
  }

  return sortResponsesByRank(
    ((data ?? []) as unknown as ResponseRow[]).map((row) =>
      mapResponse(row, hospitalLat, hospitalLon),
    ),
  );
}

function mapRpcError(error: { message: string; code?: string }): ApiError {
  const msg = error.message.toUpperCase();
  if (msg.includes("CONFLICT") || error.code === "P0001") {
    return new ApiError(409, {
      code: "CONFLICT",
      message: "This response was already updated.",
    });
  }
  if (msg.includes("NOT_FOUND") || error.code === "P0002") {
    return new ApiError(404, {
      code: "NOT_FOUND",
      message: "Donor response not found.",
    });
  }
  if (msg.includes("FORBIDDEN") || error.code === "42501") {
    return new ApiError(403, {
      code: "FORBIDDEN",
      message: "You cannot update this response.",
    });
  }
  return new ApiError(500, {
    code: "SERVER_ERROR",
    message: error.message,
  });
}

export async function markStaffResponseArrived(
  responseId: number,
): Promise<void> {
  const supabase = createStaffClient();
  const { error } = await supabase.rpc("staff_mark_response_arrived", {
    p_response_id: responseId,
  });
  if (error) throw mapRpcError(error);
}

export async function markStaffResponseDonated(
  responseId: number,
): Promise<void> {
  const supabase = createStaffClient();
  const { error } = await supabase.rpc("staff_mark_response_donated", {
    p_response_id: responseId,
  });
  if (error) throw mapRpcError(error);
}

export async function markStaffResponseNoShow(
  responseId: number,
): Promise<void> {
  const supabase = createStaffClient();
  const { error } = await supabase.rpc("staff_mark_response_no_show", {
    p_response_id: responseId,
  });
  if (error) throw mapRpcError(error);
}

export interface AlertDelivery {
  donor_id: number;
  status: "queued" | "sent" | "delivered" | "failed";
  sent_at: string | null;
  error_message: string | null;
  created_at: string;
}

/** Latest emergency-alert delivery per donor for one request, keyed by donor id. */
export async function listStaffAlertDeliveries(
  requestId: number,
): Promise<Map<number, AlertDelivery>> {
  const supabase = createStaffClient();
  const { data, error } = await supabase.rpc("staff_request_alert_deliveries", {
    p_request_id: requestId,
  });
  if (error) throw mapRpcError(error);

  const map = new Map<number, AlertDelivery>();
  for (const row of (data ?? []) as AlertDelivery[]) {
    map.set(Number(row.donor_id), row);
  }
  return map;
}

export function summarizeDeliveries(deliveries: Map<number, AlertDelivery>) {
  let sent = 0;
  let failed = 0;
  for (const row of deliveries.values()) {
    if (row.status === "failed") failed += 1;
    else sent += 1;
  }
  return { sent, failed };
}

export function summarizeResponses(responses: StaffDonorResponse[]) {
  let available = 0;
  let declined = 0;
  let noResponse = 0;
  let enRoute = 0;
  let noShow = 0;
  let arrived = 0;
  let donated = 0;

  for (const row of responses) {
    switch (row.display_status) {
      case "accepted":
        available += 1;
        break;
      case "declined":
        declined += 1;
        break;
      case "no_response":
        noResponse += 1;
        break;
      case "en_route":
        enRoute += 1;
        break;
      case "no_show":
        noShow += 1;
        break;
      case "arrived":
        arrived += 1;
        break;
      case "donated":
        donated += 1;
        break;
    }
  }

  return { available, declined, noResponse, enRoute, noShow, arrived, donated };
}
