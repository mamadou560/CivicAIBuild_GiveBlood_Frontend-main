import type { BloodTypeWithAny } from "@/lib/constants/blood-types";
import { ApiError } from "@/lib/api/errors";
import { createStaffClient } from "@/lib/supabase/staff-client";

export type Urgency = "critical" | "urgent" | "routine";

export interface CreateStaffBloodRequestInput {
  blood_type: BloodTypeWithAny;
  units_needed: number;
  urgency: Urgency;
  patient_notes?: string | null;
  contact_name: string;
  contact_phone: string;
}

export interface StaffBloodRequest {
  id: number;
  hospital_id: number;
  staff_id: number;
  blood_type: BloodTypeWithAny;
  units_needed: number;
  units_fulfilled: number;
  urgency: Urgency;
  status: "open" | "partially_fulfilled" | "fulfilled" | "expired" | "cancelled";
  patient_notes: string | null;
  contact_name: string;
  contact_phone: string;
  current_wave: number;
  wave_1_sent_at: string | null;
  wave_2_sent_at: string | null;
  wave_3_sent_at: string | null;
  expires_at: string;
  created_at: string;
}

function computeExpiresAt(urgency: Urgency, from = new Date()): string {
  const ms =
    urgency === "critical"
      ? 2 * 60 * 60 * 1000
      : urgency === "urgent"
        ? 8 * 60 * 60 * 1000
        : 48 * 60 * 60 * 1000;
  return new Date(from.getTime() + ms).toISOString();
}

async function getBloodTypeId(code: BloodTypeWithAny): Promise<number> {
  const supabase = createStaffClient();
  const { data, error } = await supabase
    .from("blood_types")
    .select("id")
    .eq("code", code)
    .maybeSingle();

  if (error) {
    throw new ApiError(500, {
      code: "SERVER_ERROR",
      message: error.message,
    });
  }
  if (!data) {
    throw new ApiError(400, {
      code: "VALIDATION_FAILED",
      message: "Unknown blood type.",
      details: { blood_type: ["Unknown blood type."] },
    });
  }
  return data.id;
}

type RequestRow = {
  id: number;
  hospital_id: number;
  staff_id: number;
  units_needed: number;
  units_fulfilled: number;
  urgency: Urgency;
  status: StaffBloodRequest["status"];
  patient_notes: string | null;
  contact_name: string;
  contact_phone: string;
  current_wave: number;
  wave_1_sent_at: string | null;
  wave_2_sent_at: string | null;
  wave_3_sent_at: string | null;
  expires_at: string;
  created_at: string;
  blood_types: { code: string } | { code: string }[] | null;
};

const REQUEST_SELECT = `
  id, hospital_id, staff_id, units_needed, units_fulfilled, urgency, status,
  patient_notes, contact_name, contact_phone, current_wave,
  wave_1_sent_at, wave_2_sent_at, wave_3_sent_at, expires_at, created_at,
  blood_types ( code )
`;

function mapRequest(row: RequestRow): StaffBloodRequest {
  const bloodType = Array.isArray(row.blood_types)
    ? row.blood_types[0]?.code
    : row.blood_types?.code;

  return {
    id: row.id,
    hospital_id: row.hospital_id,
    staff_id: row.staff_id,
    blood_type: (bloodType ?? "any") as BloodTypeWithAny,
    units_needed: row.units_needed,
    units_fulfilled: row.units_fulfilled,
    urgency: row.urgency,
    status: row.status,
    patient_notes: row.patient_notes,
    contact_name: row.contact_name,
    contact_phone: row.contact_phone,
    current_wave: row.current_wave,
    wave_1_sent_at: row.wave_1_sent_at,
    wave_2_sent_at: row.wave_2_sent_at,
    wave_3_sent_at: row.wave_3_sent_at,
    expires_at: row.expires_at,
    created_at: row.created_at,
  };
}

export async function createStaffBloodRequest(
  staffId: number,
  hospitalId: number,
  input: CreateStaffBloodRequestInput,
): Promise<StaffBloodRequest> {
  const supabase = createStaffClient();
  const bloodTypeId = await getBloodTypeId(input.blood_type);
  const now = new Date();
  const expiresAt = computeExpiresAt(input.urgency, now);
  const notes =
    input.patient_notes && input.patient_notes.trim().length > 0
      ? input.patient_notes.trim()
      : null;

  const { data, error } = await supabase
    .from("blood_requests")
    .insert({
      hospital_id: hospitalId,
      staff_id: staffId,
      blood_type_id: bloodTypeId,
      units_needed: input.units_needed,
      urgency: input.urgency,
      status: "open",
      patient_notes: notes,
      contact_name: input.contact_name.trim(),
      contact_phone: input.contact_phone,
      current_wave: 1,
      expires_at: expiresAt,
    })
    .select(REQUEST_SELECT)
    .single();

  if (error) {
    throw new ApiError(error.code === "42501" ? 403 : 500, {
      code: error.code === "42501" ? "FORBIDDEN" : "SERVER_ERROR",
      message: error.message,
    });
  }

  const created = mapRequest(data as unknown as RequestRow);

  const scheduleRes = await fetch("/api/alerts/schedule", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ requestId: created.id }),
  });

  if (!scheduleRes.ok) {
    let message = "Failed to dispatch Blood Request alerts.";
    try {
      const payload = (await scheduleRes.json()) as {
        error?: { message?: string };
      };
      if (payload.error?.message) message = payload.error.message;
    } catch {
      /* non-JSON */
    }
    throw new ApiError(scheduleRes.status >= 500 ? 500 : scheduleRes.status, {
      code:
        scheduleRes.status === 401
          ? "UNAUTHENTICATED"
          : scheduleRes.status === 403
            ? "FORBIDDEN"
            : scheduleRes.status === 404
              ? "NOT_FOUND"
              : "SERVER_ERROR",
      message,
    });
  }

  return (await fetchStaffBloodRequest(created.id)) ?? created;
}

export async function fetchStaffBloodRequest(
  requestId: number,
): Promise<StaffBloodRequest | null> {
  const supabase = createStaffClient();
  const { data, error } = await supabase
    .from("blood_requests")
    .select(REQUEST_SELECT)
    .eq("id", requestId)
    .maybeSingle();

  if (error) {
    throw new ApiError(500, {
      code: "SERVER_ERROR",
      message: error.message,
    });
  }
  if (!data) return null;
  return mapRequest(data as unknown as RequestRow);
}

export type StaffRequestListFilter =
  | "active"
  | "open"
  | "partially_fulfilled"
  | "fulfilled"
  | "expired"
  | "cancelled"
  | "all";

export interface StaffBloodRequestListItem extends StaffBloodRequest {
  response_count: number;
}

export interface ListStaffBloodRequestsResult {
  items: StaffBloodRequestListItem[];
  total: number;
  page: number;
  perPage: number;
}

type ListRow = RequestRow & {
  donor_responses: { count: number }[] | null;
};

function responseCount(row: ListRow): number {
  const embed = row.donor_responses;
  if (!embed || embed.length === 0) return 0;
  return embed[0]?.count ?? 0;
}

export async function listStaffBloodRequests(options: {
  hospitalId: number;
  filter?: StaffRequestListFilter;
  page?: number;
  perPage?: number;
}): Promise<ListStaffBloodRequestsResult> {
  const hospitalId = options.hospitalId;
  const filter = options.filter ?? "active";
  const page = Math.max(1, options.page ?? 1);
  const perPage = Math.min(50, Math.max(1, options.perPage ?? 20));
  const from = (page - 1) * perPage;
  const to = from + perPage - 1;

  const supabase = createStaffClient();
  let query = supabase
    .from("blood_requests")
    .select(`${REQUEST_SELECT}, donor_responses(count)`, { count: "exact" })
    .eq("hospital_id", hospitalId)
    .order("created_at", { ascending: false })
    .range(from, to);

  if (filter === "active") {
    query = query.in("status", ["open", "partially_fulfilled"]);
  } else if (filter !== "all") {
    query = query.eq("status", filter);
  }

  const { data, error, count } = await query;

  if (error) {
    throw new ApiError(error.code === "42501" ? 403 : 500, {
      code: error.code === "42501" ? "FORBIDDEN" : "SERVER_ERROR",
      message: error.message,
    });
  }

  const items = ((data ?? []) as unknown as ListRow[]).map((row) => ({
    ...mapRequest(row),
    response_count: responseCount(row),
  }));

  return {
    items,
    total: count ?? items.length,
    page,
    perPage,
  };
}
