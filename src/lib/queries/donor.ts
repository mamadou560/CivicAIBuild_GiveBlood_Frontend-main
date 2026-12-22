"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";

import { api } from "@/lib/api/client";
import type {
  Donor,
  DonorRequestView,
  DonorResponseStatus,
} from "@/lib/api/donor";
import { useAuth } from "@/lib/auth/auth-context";
import {
  fetchActiveRequests,
  fetchDonations,
  fetchDonorRequest,
  markDonorEnRoute,
  respondToDonorRequest,
  type DonorRequestDetail,
  updateDonorAvailability,
  setDonorBloodType,
  updateDonorProfile,
} from "@/lib/supabase/donor-queries";
import { fetchBloodGroupStats } from "@/lib/supabase/blood-group-stats";
import { fetchInbox, fetchResponseHistory } from "@/lib/supabase/donor-history";

export const donorKeys = {
  me: ["donor", "me"] as const,
  activeRequests: ["donor", "requests", "active"] as const,
  request: (id: number) => ["donor", "requests", id] as const,
  donations: ["donor", "me", "donations"] as const,
  bloodGroupStats: ["donor", "stats", "blood-groups"] as const,
  responseHistory: ["donor", "me", "response-history"] as const,
  inbox: ["donor", "me", "inbox"] as const,
};

async function fetchDonorMe(): Promise<Donor> {
  const { data } = await api.GET("/donors/me");
  const donor = data?.data;
  if (!donor) throw new Error("Donor profile missing from response");
  return donor;
}

export function useDonorMe(initialDonor?: Donor | null) {
  return useQuery({
    queryKey: donorKeys.me,
    queryFn: fetchDonorMe,
    initialData: initialDonor ?? undefined,
    initialDataUpdatedAt: 0,
  });
}

export function useActiveRequests(enabled = true) {
  return useQuery({
    queryKey: donorKeys.activeRequests,
    queryFn: fetchActiveRequests,
    enabled,
    refetchInterval: 10_000,
    refetchIntervalInBackground: false,
  });
}

export function useAvailabilityMutation() {
  const { donor, login } = useAuth();

  return useMutation({
    mutationFn: updateDonorAvailability,
    onMutate: (isAvailable) => {
      const previous = donor;
      if (donor) login({ ...donor, is_available: isAvailable });
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) login(context.previous);
    },
    onSuccess: (updated) => login(updated),
  });
}

export function useDonorRequest(id: number, enabled = true) {
  return useQuery({
    queryKey: donorKeys.request(id),
    queryFn: () => fetchDonorRequest(id),
    enabled: enabled && Number.isFinite(id),
    refetchInterval: 15_000,
    refetchIntervalInBackground: false,
  });
}

export function useRespondToRequest(id: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (status: DonorResponseStatus) =>
      respondToDonorRequest(id, status),
    onSuccess: (response) => {
      queryClient.setQueryData<DonorRequestView | undefined>(
        donorKeys.request(id),
        (prev) => (prev ? { ...prev, my_response: response.status } : prev),
      );
      queryClient.invalidateQueries({ queryKey: donorKeys.request(id) });
      queryClient.invalidateQueries({ queryKey: donorKeys.activeRequests });
    },
  });
}

export function useMarkEnRoute(id: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => markDonorEnRoute(id),
    onSuccess: (enRouteAt) => {
      queryClient.setQueryData<DonorRequestDetail | undefined>(
        donorKeys.request(id),
        (prev) => (prev ? { ...prev, my_en_route_at: enRouteAt } : prev),
      );
      queryClient.invalidateQueries({ queryKey: donorKeys.request(id) });
    },
  });
}

export function useDonations(enabled = true) {
  return useQuery({
    queryKey: donorKeys.donations,
    queryFn: fetchDonations,
    enabled,
  });
}

export function useBloodGroupStats(enabled = true) {
  return useQuery({
    queryKey: donorKeys.bloodGroupStats,
    queryFn: fetchBloodGroupStats,
    enabled,
    staleTime: 60_000,
  });
}

export function useSetDonorBloodType() {
  const { login } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: setDonorBloodType,
    onSuccess: (updated) => {
      login(updated);
      queryClient.setQueryData(donorKeys.me, updated);
    },
  });
}

export function useUpdateDonor() {
  const { login } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: updateDonorProfile,
    onSuccess: (updated) => {
      login(updated);
      queryClient.setQueryData(donorKeys.me, updated);
    },
  });
}

export function primeDonorCache(
  queryClient: QueryClient,
  donor: Donor,
): void {
  queryClient.setQueryData(donorKeys.me, donor);
}

export function useResponseHistory(enabled = true) {
  return useQuery({
    queryKey: donorKeys.responseHistory,
    queryFn: fetchResponseHistory,
    enabled,
  });
}

export function useInbox(enabled = true) {
  return useQuery({
    queryKey: donorKeys.inbox,
    queryFn: fetchInbox,
    enabled,
  });
}
