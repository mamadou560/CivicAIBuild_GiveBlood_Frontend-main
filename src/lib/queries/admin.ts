"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";

import {
  cancelAdminRequest,
  createAdminHospitalStaff,
  fetchAdminDonors,
  fetchAdminHospitalStaff,
  fetchAdminHospitals,
  fetchAdminHospitalsWithStaffCounts,
  fetchAdminInventory,
  fetchAdminRequests,
  fetchAdminStatsOverview,
  updateAdminDonorStatus,
  type AdminDonorListParams,
  type AdminDonorListResult,
  type AdminRequestListParams,
  type AdminRequestListResult,
  type CreateStaffRequest,
} from "@/lib/api/admin";
import { messages } from "@/lib/i18n/messages";

export const adminKeys = {
  statsOverview: ["admin", "stats", "overview"] as const,
  statsInventory: ["admin", "stats", "inventory"] as const,
  donors: (params: AdminDonorListParams) =>
    ["admin", "donors", params] as const,
  hospitals: ["admin", "hospitals"] as const,
  hospitalDirectory: ["admin", "hospitals", "directory"] as const,
  hospitalStaff: (id: number) => ["admin", "hospitals", id, "staff"] as const,
  requests: (params: AdminRequestListParams) =>
    ["admin", "requests", params] as const,
};

const POLL_MS = 30_000;

export function useAdminStatsOverview(enabled = true) {
  return useQuery({
    queryKey: adminKeys.statsOverview,
    queryFn: fetchAdminStatsOverview,
    enabled,
    refetchInterval: POLL_MS,
    refetchIntervalInBackground: false,
  });
}

export function useAdminInventory(enabled = true) {
  return useQuery({
    queryKey: adminKeys.statsInventory,
    queryFn: fetchAdminInventory,
    enabled,
    refetchInterval: POLL_MS,
    refetchIntervalInBackground: false,
  });
}

export function useRefreshAdminDashboard() {
  const client = useQueryClient();
  return () =>
    Promise.all([
      client.invalidateQueries({ queryKey: adminKeys.statsOverview }),
      client.invalidateQueries({ queryKey: adminKeys.statsInventory }),
    ]);
}

export function useAdminDonors(params: AdminDonorListParams, enabled = true) {
  return useQuery({
    queryKey: adminKeys.donors(params),
    queryFn: () => fetchAdminDonors(params),
    enabled,
    placeholderData: (previous) => previous,
  });
}

export function useAdminDonorStatusMutation(params: AdminDonorListParams) {
  const client = useQueryClient();
  const key = adminKeys.donors(params);

  return useMutation({
    mutationFn: ({ id, is_active }: { id: number; is_active: boolean }) =>
      updateAdminDonorStatus(id, is_active),
    onMutate: async ({ id, is_active }) => {
      await client.cancelQueries({ queryKey: key });
      const previous = client.getQueryData<AdminDonorListResult>(key);
      if (previous) {
        client.setQueryData<AdminDonorListResult>(key, {
          ...previous,
          donors: previous.donors.map((donor) =>
            donor.id === id ? { ...donor, is_active } : donor,
          ),
        });
      }
      return { previous };
    },
    onError: (_err, vars, context) => {
      if (context?.previous) {
        client.setQueryData(key, context.previous);
      }
      toast.error(
        vars.is_active
          ? messages.admin.donors.reactivateError
          : messages.admin.donors.deactivateError,
      );
    },
    onSuccess: (_data, vars) => {
      toast.success(
        vars.is_active
          ? messages.admin.donors.reactivateSuccess
          : messages.admin.donors.deactivateSuccess,
      );
    },
    onSettled: () => {
      void client.invalidateQueries({ queryKey: ["admin", "donors"] });
    },
  });
}

export function useAdminHospitals(enabled = true) {
  return useQuery({
    queryKey: adminKeys.hospitals,
    queryFn: fetchAdminHospitalsWithStaffCounts,
    enabled,
  });
}

export function useAdminHospitalStaff(hospitalId: number, enabled = true) {
  return useQuery({
    queryKey: adminKeys.hospitalStaff(hospitalId),
    queryFn: () => fetchAdminHospitalStaff(hospitalId),
    enabled: enabled && Number.isFinite(hospitalId) && hospitalId > 0,
  });
}

export function useCreateAdminHospitalStaff(hospitalId: number) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (body: CreateStaffRequest) =>
      createAdminHospitalStaff(hospitalId, body),
    onSuccess: async () => {
      toast.success(messages.admin.hospitals.createStaffSuccess);
      await Promise.all([
        client.invalidateQueries({
          queryKey: adminKeys.hospitalStaff(hospitalId),
        }),
        client.invalidateQueries({ queryKey: adminKeys.hospitals }),
        client.invalidateQueries({ queryKey: adminKeys.hospitalDirectory }),
      ]);
    },
  });
}

export function useAdminHospitalDirectory(enabled = true) {
  return useQuery({
    queryKey: adminKeys.hospitalDirectory,
    queryFn: fetchAdminHospitals,
    enabled,
    staleTime: 60_000,
  });
}

const REQUESTS_POLL_MS = 15_000;

export function useAdminRequests(
  params: AdminRequestListParams,
  enabled = true,
) {
  return useQuery({
    queryKey: adminKeys.requests(params),
    queryFn: () => fetchAdminRequests(params),
    enabled,
    refetchInterval: REQUESTS_POLL_MS,
    refetchIntervalInBackground: false,
    placeholderData: (previous) => previous,
  });
}

export function useCancelAdminRequest(params: AdminRequestListParams) {
  const client = useQueryClient();
  const key = adminKeys.requests(params);

  return useMutation({
    mutationFn: (id: number) => cancelAdminRequest(id),
    onMutate: async (id) => {
      await client.cancelQueries({ queryKey: key });
      const previous = client.getQueryData<AdminRequestListResult>(key);
      if (previous) {
        client.setQueryData<AdminRequestListResult>(key, {
          ...previous,
          requests: previous.requests.map((request) =>
            request.id === id
              ? { ...request, status: "cancelled" as const }
              : request,
          ),
        });
      }
      return { previous };
    },
    onError: (_err, _id, context) => {
      if (context?.previous) {
        client.setQueryData(key, context.previous);
      }
      toast.error(messages.admin.requests.cancelError);
    },
    onSuccess: () => {
      toast.success(messages.admin.requests.cancelSuccess);
    },
    onSettled: () => {
      void client.invalidateQueries({ queryKey: ["admin", "requests"] });
    },
  });
}
