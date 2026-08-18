"use client";

import { useQuery } from "@tanstack/react-query";

import { fetchCentres } from "@/lib/supabase/centres";

export const centresKeys = {
  list: ["centres"] as const,
};

export function useCentres() {
  return useQuery({
    queryKey: centresKeys.list,
    queryFn: fetchCentres,
    staleTime: 5 * 60_000,
  });
}
