import { api, envelope } from "@/lib/api/client";
import {
  clearAdminSession,
  setAdminProfile,
  setAdminToken,
  type Admin,
} from "@/lib/api/admin-token-store";
import type { components } from "@/lib/api/types";

export type { Admin };
export type AdminStatsOverview = components["schemas"]["AdminStatsOverview"];
export type HospitalInventorySummary =
  components["schemas"]["HospitalInventorySummary"];

export interface AdminLoginResult {
  token: string;
  admin: Admin;
}

export async function loginAdmin(
  email: string,
  password: string,
): Promise<AdminLoginResult> {
  const payload = await envelope(
    api.POST("/auth/admin/login", {
      body: { email, password },
    }),
  );

  const token = payload?.token;
  const admin = payload?.admin;
  if (!token || !admin) {
    throw new Error("Invalid admin login response");
  }

  setAdminToken(token);
  setAdminProfile(admin);
  return { token, admin };
}

export async function logoutAdmin(): Promise<void> {
  try {
    await api.POST("/auth/admin/logout", {});
  } catch {
    /* clear local session regardless */
  } finally {
    clearAdminSession();
  }
}

export async function fetchAdminStatsOverview(): Promise<AdminStatsOverview> {
  const data = await envelope(api.GET("/admin/stats/overview"));
  return data ?? {};
}

export async function fetchAdminInventory(): Promise<
  HospitalInventorySummary[]
> {
  const data = await envelope(api.GET("/admin/stats/inventory"));
  return data ?? [];
}

export type AdminDonor = components["schemas"]["Donor"] & {
  is_active?: boolean;
};

export type PaginationMeta = components["schemas"]["PaginationMeta"];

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

export async function fetchAdminDonors(
  params: AdminDonorListParams,
): Promise<AdminDonorListResult> {
  const { data } = await api.GET("/admin/donors", {
    params: {
      query: {
        page: params.page,
        per_page: params.per_page,
        search: params.search || undefined,
        blood_type: params.blood_type,
        city: params.city || undefined,
        is_verified: params.is_verified,
      },
    },
  });

  return {
    donors: (data?.data ?? []) as AdminDonor[],
    meta: data?.meta ?? {
      page: params.page,
      per_page: params.per_page,
      total: 0,
    },
  };
}

export async function updateAdminDonorStatus(
  id: number,
  is_active: boolean,
): Promise<void> {
  await api.PUT("/admin/donors/{id}/status", {
    params: { path: { id } },
    body: { is_active },
  });
}

export type AdminHospital = components["schemas"]["Hospital"];
export type AdminHospitalStaff = components["schemas"]["HospitalStaff"];
export type CreateStaffRequest = components["schemas"]["CreateStaffRequest"];

export interface AdminHospitalListItem extends AdminHospital {
  staff_count: number;
}

export async function fetchAdminHospitals(): Promise<AdminHospital[]> {
  const data = await envelope(api.GET("/admin/hospitals"));
  return data ?? [];
}

export async function fetchAdminHospitalStaff(
  hospitalId: number,
): Promise<AdminHospitalStaff[]> {
  const data = await envelope(
    api.GET("/admin/hospitals/{id}/staff", {
      params: { path: { id: hospitalId } },
    }),
  );
  return data ?? [];
}

export async function fetchAdminHospitalsWithStaffCounts(): Promise<
  AdminHospitalListItem[]
> {
  const hospitals = await fetchAdminHospitals();
  const staffLists = await Promise.all(
    hospitals.map((hospital) =>
      hospital.id != null
        ? fetchAdminHospitalStaff(hospital.id)
        : Promise.resolve([]),
    ),
  );
  return hospitals.map((hospital, index) => ({
    ...hospital,
    staff_count: staffLists[index].length,
  }));
}

export async function createAdminHospitalStaff(
  hospitalId: number,
  body: CreateStaffRequest,
): Promise<AdminHospitalStaff> {
  const { data } = await api.POST("/admin/hospitals/{id}/staff", {
    params: { path: { id: hospitalId } },
    body,
  });
  const staff = data?.data;
  if (!staff) throw new Error("Staff create response missing data");
  return staff;
}

export type AdminBloodRequest = components["schemas"]["BloodRequest"];
export type BloodRequestStatus = components["schemas"]["BloodRequestStatus"];
export type Urgency = components["schemas"]["Urgency"];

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

export async function fetchAdminRequests(
  params: AdminRequestListParams,
): Promise<AdminRequestListResult> {
  const { data } = await api.GET("/admin/requests", {
    params: {
      query: {
        page: params.page,
        per_page: params.per_page,
        status: params.status,
        hospital_id: params.hospital_id,
      },
    },
  });

  return {
    requests: data?.data ?? [],
    meta: data?.meta ?? {
      page: params.page,
      per_page: params.per_page,
      total: 0,
    },
  };
}

export async function cancelAdminRequest(id: number): Promise<void> {
  await api.PUT("/admin/requests/{id}/cancel", {
    params: { path: { id } },
  });
}
