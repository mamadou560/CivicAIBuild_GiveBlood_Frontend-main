import type { components } from "@/lib/api/types";
import { ApiError } from "@/lib/api/errors";
import { heatmapStockLevel } from "@/lib/admin/dashboard-utils";
import {
  BLOOD_TYPES,
  type BloodType,
  type BloodTypeWithAny,
} from "@/lib/constants/blood-types";
import { createAdminPortalClient } from "@/lib/supabase/admin-client";

export type Admin = components["schemas"]["Admin"];
export type AdminStatsOverview = components["schemas"]["AdminStatsOverview"];
export type HospitalInventorySummary =
  components["schemas"]["HospitalInventorySummary"];
export type AdminDonor = components["schemas"]["Donor"] & {
  is_active?: boolean;
};
export type PaginationMeta = components["schemas"]["PaginationMeta"];
export type AdminHospital = components["schemas"]["Hospital"];
export type AdminHospitalStaff = components["schemas"]["HospitalStaff"];
export type CreateStaffRequest = components["schemas"]["CreateStaffRequest"];
export type AdminBloodRequest = components["schemas"]["BloodRequest"];
export type BloodRequestStatus = components["schemas"]["BloodRequestStatus"];
export type Urgency = components["schemas"]["Urgency"];

export interface AdminHospitalListItem extends AdminHospital {
  staff_count: number;
}

export interface AdminDonorListParams {
  page: number;
  per_page: number;
  search?: string;
  blood_type?: components["schemas"]["BloodType"];
  city?: string;
  is_verified?: boolean;
}

export interface AdminDonorListResult {
  donors: AdminDonor[];
  meta: PaginationMeta;
}

export interface AdminRequestListParams {
  page: number;
  per_page: number;
  status?: BloodRequestStatus;
  hospital_id?: number;
}

export interface AdminRequestListResult {
  requests: AdminBloodRequest[];
  meta: PaginationMeta;
}

function throwQueryError(error: { code?: string; message: string }): never {
  const forbidden = error.code === "42501";
  const notFound = error.code === "P0002";
  throw new ApiError(forbidden ? 403 : notFound ? 404 : 500, {
    code: forbidden ? "FORBIDDEN" : notFound ? "NOT_FOUND" : "SERVER_ERROR",
    message: error.message,
  });
}

function nestedCode(
  rel: { code: string } | { code: string }[] | null,
): string | undefined {
  if (!rel) return undefined;
  const code = Array.isArray(rel) ? rel[0]?.code : rel.code;
  return code;
}

function asBloodType(code: string | undefined): BloodType | undefined {
  if (!code) return undefined;
  return (BLOOD_TYPES as readonly string[]).includes(code)
    ? (code as BloodType)
    : undefined;
}

function asBloodTypeWithAny(
  code: string | undefined,
): BloodTypeWithAny | undefined {
  if (!code) return undefined;
  if (code === "any") return "any";
  return asBloodType(code);
}

function sanitizeIlike(value: string): string {
  return value.replace(/[%_,()]/g, " ").trim();
}

function isEligibleFromDate(nextEligible: string | null | undefined): boolean {
  if (!nextEligible) return true;
  return nextEligible <= new Date().toISOString().slice(0, 10);
}

export async function fetchAdminStatsOverview(): Promise<AdminStatsOverview> {
  const supabase = createAdminPortalClient();
  const { data, error } = await supabase.rpc("admin_stats_overview");
  if (error) throwQueryError(error);
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return {};
  }
  return data as AdminStatsOverview;
}

type InventoryRow = {
  hospital_id: number;
  units_available: number;
  updated_at: string;
  blood_types: { code: string } | { code: string }[] | null;
};

type HospitalNameRow = {
  id: number;
  name: string;
  city: string;
};

export async function fetchAdminInventory(): Promise<
  HospitalInventorySummary[]
> {
  const supabase = createAdminPortalClient();
  const [hospitalsRes, inventoryRes] = await Promise.all([
    supabase.from("hospitals").select("id, name, city").order("name"),
    supabase
      .from("blood_inventory")
      .select("hospital_id, units_available, updated_at, blood_types ( code )"),
  ]);

  if (hospitalsRes.error) throwQueryError(hospitalsRes.error);
  if (inventoryRes.error) throwQueryError(inventoryRes.error);

  const hospitals = (hospitalsRes.data ?? []) as HospitalNameRow[];
  const inventory = (inventoryRes.data ?? []) as InventoryRow[];

  const byHospital = new Map<number, InventoryRow[]>();
  for (const row of inventory) {
    const list = byHospital.get(row.hospital_id) ?? [];
    list.push(row);
    byHospital.set(row.hospital_id, list);
  }

  return hospitals.map((hospital) => {
    const rows = byHospital.get(hospital.id) ?? [];
    const items = BLOOD_TYPES.map((type) => {
      const row = rows.find((item) => nestedCode(item.blood_types) === type);
      const units = row?.units_available ?? 0;
      return {
        blood_type: type,
        units_available: units,
        status: heatmapStockLevel(units),
        updated_at: row?.updated_at,
      };
    });
    return {
      hospital_id: hospital.id,
      hospital_name: hospital.name,
      city: hospital.city,
      inventory: items,
    };
  });
}

type DonorListRow = {
  id: number;
  name: string;
  phone: string;
  city: string;
  is_verified: boolean;
  is_active: boolean;
  last_donation_date: string | null;
  next_eligible_date: string | null;
  total_donations: number;
  created_at: string;
  blood_types: { code: string } | { code: string }[] | null;
};

export async function fetchAdminDonors(
  params: AdminDonorListParams,
): Promise<AdminDonorListResult> {
  const page = Math.max(1, params.page);
  const perPage = Math.min(100, Math.max(1, params.per_page));
  const from = (page - 1) * perPage;
  const to = from + perPage - 1;

  const supabase = createAdminPortalClient();
  let query = supabase
    .from("donors")
    .select(
      `
      id, name, phone, city, is_verified, is_active,
      last_donation_date, next_eligible_date, total_donations, created_at,
      blood_types ( code )
    `,
      { count: "exact" },
    );

  const search = params.search ? sanitizeIlike(params.search) : "";
  if (search) {
    query = query.or(`name.ilike.%${search}%,phone.ilike.%${search}%`);
  }

  if (params.blood_type) {
    const { data: typeRow, error: typeError } = await supabase
      .from("blood_types")
      .select("id")
      .eq("code", params.blood_type)
      .maybeSingle();
    if (typeError) throwQueryError(typeError);
    if (typeRow) query = query.eq("blood_type_id", typeRow.id);
  }

  if (typeof params.is_verified === "boolean") {
    query = query.eq("is_verified", params.is_verified);
  }
  if (params.city) {
    query = query.eq("city", params.city);
  }

  const { data, error, count } = await query
    .order("created_at", { ascending: false })
    .range(from, to);

  if (error) throwQueryError(error);

  const donors: AdminDonor[] = ((data ?? []) as DonorListRow[]).map((row) => ({
    id: row.id,
    name: row.name,
    phone: row.phone,
    blood_type: asBloodType(nestedCode(row.blood_types)) ?? "unknown",
    city: row.city,
    is_verified: row.is_verified,
    is_active: row.is_active,
    last_donation_date: row.last_donation_date,
    next_eligible_date: row.next_eligible_date,
    is_eligible: isEligibleFromDate(row.next_eligible_date),
    total_donations: row.total_donations,
    created_at: row.created_at,
  }));

  return {
    donors,
    meta: {
      page,
      per_page: perPage,
      total: count ?? 0,
    },
  };
}

export async function updateAdminDonorStatus(
  id: number,
  is_active: boolean,
): Promise<void> {
  const supabase = createAdminPortalClient();
  const { error } = await supabase.rpc("admin_set_donor_active", {
    p_donor_id: id,
    p_is_active: is_active,
  });
  if (error) throwQueryError(error);
}

export async function fetchAdminHospitals(): Promise<AdminHospital[]> {
  const supabase = createAdminPortalClient();
  const { data, error } = await supabase
    .from("hospitals")
    .select(
      "id, name, city, region, latitude, longitude, phone, operating_hours, is_active",
    )
    .order("name");

  if (error) throwQueryError(error);
  return (data ?? []) as AdminHospital[];
}

export async function fetchAdminHospitalStaff(
  hospitalId: number,
): Promise<AdminHospitalStaff[]> {
  const supabase = createAdminPortalClient();
  const { data, error } = await supabase
    .from("hospital_staff")
    .select("id, hospital_id, name, email, phone, role, is_active")
    .eq("hospital_id", hospitalId)
    .order("name");

  if (error) throwQueryError(error);
  return (data ?? []) as AdminHospitalStaff[];
}

export async function fetchAdminHospitalsWithStaffCounts(): Promise<
  AdminHospitalListItem[]
> {
  const supabase = createAdminPortalClient();
  const [hospitalsRes, staffRes] = await Promise.all([
    supabase
      .from("hospitals")
      .select(
        "id, name, city, region, latitude, longitude, phone, operating_hours, is_active",
      )
      .order("name"),
    supabase.from("hospital_staff").select("hospital_id"),
  ]);

  if (hospitalsRes.error) throwQueryError(hospitalsRes.error);
  if (staffRes.error) throwQueryError(staffRes.error);

  const counts = new Map<number, number>();
  for (const row of staffRes.data ?? []) {
    counts.set(row.hospital_id, (counts.get(row.hospital_id) ?? 0) + 1);
  }

  return ((hospitalsRes.data ?? []) as AdminHospital[]).map((hospital) => ({
    ...hospital,
    staff_count: hospital.id != null ? (counts.get(hospital.id) ?? 0) : 0,
  }));
}

export async function createAdminHospitalStaff(
  hospitalId: number,
  body: CreateStaffRequest,
): Promise<AdminHospitalStaff> {
  const response = await fetch(`/api/admin/hospitals/${hospitalId}/staff`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
  });

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    /* non-JSON */
  }

  if (!response.ok) {
    const envelope = payload as {
      error?: { code?: string; message?: string; details?: Record<string, string[]> };
    };
    throw new ApiError(response.status, {
      code:
        envelope?.error?.code === "VALIDATION_FAILED" ||
        envelope?.error?.code === "CONFLICT" ||
        envelope?.error?.code === "FORBIDDEN" ||
        envelope?.error?.code === "UNAUTHENTICATED" ||
        envelope?.error?.code === "NOT_FOUND"
          ? envelope.error.code
          : "SERVER_ERROR",
      message: envelope?.error?.message ?? "Failed to create staff account",
      details: envelope?.error?.details,
    });
  }

  const staff = (payload as { data?: AdminHospitalStaff })?.data;
  if (!staff) {
    throw new ApiError(500, {
      code: "SERVER_ERROR",
      message: "Staff create response missing data",
    });
  }
  return staff;
}

type RequestListRow = {
  id: number;
  hospital_id: number;
  staff_id: number;
  units_needed: number;
  units_fulfilled: number;
  urgency: Urgency;
  status: BloodRequestStatus;
  current_wave: number;
  expires_at: string;
  created_at: string;
  blood_types: { code: string } | { code: string }[] | null;
  hospitals:
    | {
        id: number;
        name: string;
        city: string;
        region: string;
        phone: string;
        operating_hours: string;
        is_active: boolean;
      }
    | {
        id: number;
        name: string;
        city: string;
        region: string;
        phone: string;
        operating_hours: string;
        is_active: boolean;
      }[]
    | null;
};

function nestedHospital(
  rel: RequestListRow["hospitals"],
): AdminHospital | undefined {
  if (!rel) return undefined;
  return Array.isArray(rel) ? rel[0] : rel;
}

export async function fetchAdminRequests(
  params: AdminRequestListParams,
): Promise<AdminRequestListResult> {
  const page = Math.max(1, params.page);
  const perPage = Math.min(100, Math.max(1, params.per_page));
  const from = (page - 1) * perPage;
  const to = from + perPage - 1;

  const supabase = createAdminPortalClient();
  let query = supabase.from("blood_requests").select(
    `
      id, hospital_id, staff_id, units_needed, units_fulfilled,
      urgency, status, current_wave, expires_at, created_at,
      blood_types ( code ),
      hospitals ( id, name, city, region, phone, operating_hours, is_active )
    `,
    { count: "exact" },
  );

  if (params.status) query = query.eq("status", params.status);
  if (params.hospital_id) query = query.eq("hospital_id", params.hospital_id);

  const { data, error, count } = await query
    .order("created_at", { ascending: false })
    .range(from, to);

  if (error) throwQueryError(error);

  const requests: AdminBloodRequest[] = ((data ?? []) as RequestListRow[]).map(
    (row) => ({
      id: row.id,
      hospital_id: row.hospital_id,
      hospital: nestedHospital(row.hospitals),
      staff_id: row.staff_id,
      blood_type: asBloodTypeWithAny(nestedCode(row.blood_types)),
      units_needed: row.units_needed,
      units_fulfilled: row.units_fulfilled,
      urgency: row.urgency,
      status: row.status,
      current_wave: row.current_wave,
      expires_at: row.expires_at,
      created_at: row.created_at,
    }),
  );

  return {
    requests,
    meta: {
      page,
      per_page: perPage,
      total: count ?? 0,
    },
  };
}

export async function cancelAdminRequest(id: number): Promise<void> {
  const supabase = createAdminPortalClient();
  const { error } = await supabase.rpc("admin_cancel_blood_request", {
    p_request_id: id,
  });
  if (error) throwQueryError(error);
}
