"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import type { LucideIcon } from "lucide-react";
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  MapPin,
  Plus,
  RefreshCw,
  Users,
} from "lucide-react";

import {
  BloodTypeBadge,
  InventoryStatusBadge,
  UrgencyBadge,
} from "@/components/badges";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useStaffAuth } from "@/lib/auth/staff-auth-context";
import { messages } from "@/lib/i18n/messages";
import { fetchHospitalTodayStats } from "@/lib/supabase/staff-dashboard";
import { listStaffInventory } from "@/lib/supabase/staff-inventory";
import { listStaffBloodRequests } from "@/lib/supabase/staff-requests";
import { cn } from "@/lib/utils";

export function HospitalDashboard() {
  const { staff } = useStaffAuth();
  const hospitalId = staff?.hospital_id;

  const activeQuery = useQuery({
    queryKey: ["hospital", "dashboard", "active", hospitalId],
    queryFn: () =>
      listStaffBloodRequests({
        hospitalId: hospitalId!,
        filter: "active",
        page: 1,
        perPage: 5,
      }),
    enabled: Boolean(hospitalId),
    refetchInterval: 15_000,
    refetchIntervalInBackground: false,
  });

  const inventoryQuery = useQuery({
    queryKey: ["hospital", "dashboard", "inventory", hospitalId],
    queryFn: () => listStaffInventory(hospitalId!),
    enabled: Boolean(hospitalId),
    refetchInterval: 15_000,
    refetchIntervalInBackground: false,
  });

  const todayQuery = useQuery({
    queryKey: ["hospital", "dashboard", "today", hospitalId],
    queryFn: () => fetchHospitalTodayStats(hospitalId!),
    enabled: Boolean(hospitalId),
    refetchInterval: 15_000,
    refetchIntervalInBackground: false,
  });

  if (!staff) return null;

  return (
    <section className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold text-slate-900 md:text-3xl">
            {staff.hospital.name}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <MapPin aria-hidden className="size-3.5" />
              {staff.hospital.city}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock aria-hidden className="size-3.5" />
              {messages.hospital.dashboard.operatingHours}:{" "}
              {staff.hospital.operating_hours}
            </span>
          </div>
        </div>
        <Link
          href="/hospital/requests/new"
          className={cn(
            buttonVariants({ variant: "default" }),
            "inline-flex h-11 w-fit shrink-0 items-center gap-2",
          )}
        >
          <Plus aria-hidden className="size-4" />
          {messages.hospital.dashboard.newRequestCta}
        </Link>
      </header>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatTile
          label={messages.hospital.dashboard.todayRequests}
          value={todayQuery.data?.requests_posted}
          loading={todayQuery.isLoading}
          Icon={ClipboardList}
          enterDelayMs={0}
        />
        <StatTile
          label={messages.hospital.dashboard.todayResponded}
          value={todayQuery.data?.donors_responded}
          loading={todayQuery.isLoading}
          Icon={Users}
          enterDelayMs={40}
        />
        <StatTile
          label={messages.hospital.dashboard.todayDonations}
          value={todayQuery.data?.donations_completed}
          loading={todayQuery.isLoading}
          Icon={CheckCircle2}
          enterDelayMs={80}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
        <section
          className={cn(
            "rounded-xl bg-white p-4 ring-1 ring-slate-200 sm:p-5",
            !activeQuery.isLoading && "hospital-fade-in",
          )}
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-slate-900">
              {messages.hospital.dashboard.activeTitle}
            </h2>
            <Link
              href="/hospital/requests"
              className="text-sm font-medium text-red-600 underline-offset-2 transition-colors duration-150 hover:text-red-700 hover:underline"
            >
              {messages.hospital.nav.requests}
            </Link>
          </div>

          <div className="mt-4">
            {activeQuery.isLoading ? (
              <div className="flex flex-col gap-2">
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
              </div>
            ) : activeQuery.isError ? (
              <div className="flex flex-col items-start gap-3">
                <p className="text-sm text-slate-600">
                  {messages.hospital.requests.listLoadError}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  className="h-11"
                  onClick={() => void activeQuery.refetch()}
                >
                  <RefreshCw aria-hidden className="mr-2 size-4" />
                  {messages.hospital.requests.listRetry}
                </Button>
              </div>
            ) : !activeQuery.data || activeQuery.data.items.length === 0 ? (
              <div className="flex flex-col items-start gap-3 rounded-lg bg-slate-50 px-4 py-6">
                <p className="text-sm text-slate-600">
                  {messages.hospital.dashboard.activeEmpty}
                </p>
                <Link
                  href="/hospital/requests/new"
                  className={cn(
                    buttonVariants({ variant: "default" }),
                    "h-11",
                  )}
                >
                  {messages.hospital.dashboard.activePostCta}
                </Link>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {activeQuery.data.items.map((request) => (
                  <li
                    key={request.id}
                    className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <UrgencyBadge urgency={request.urgency} size="sm" />
                      {request.blood_type === "any" ? (
                        <span className="text-sm font-medium text-slate-800">
                          {messages.hospital.requests.anyType}
                        </span>
                      ) : (
                        <BloodTypeBadge type={request.blood_type} size="sm" />
                      )}
                      <span className="text-sm text-slate-600">
                        {messages.hospital.dashboard.unitsShort(
                          request.units_fulfilled,
                          request.units_needed,
                        )}
                      </span>
                      <span className="text-sm text-slate-500">
                        {messages.hospital.dashboard.responsesShort(
                          request.response_count,
                        )}
                      </span>
                    </div>
                    <Link
                      href={`/hospital/requests/${request.id}`}
                      className={cn(
                        buttonVariants({ variant: "outline", size: "sm" }),
                        "h-11 w-fit px-3",
                      )}
                    >
                      {messages.hospital.dashboard.activeView}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section
          className={cn(
            "rounded-xl bg-white p-4 ring-1 ring-slate-200 sm:p-5",
            !inventoryQuery.isLoading && "hospital-fade-in",
          )}
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-slate-900">
              {messages.hospital.dashboard.stockTitle}
            </h2>
            <Link
              href="/hospital/inventory"
              className="text-sm font-medium text-red-600 underline-offset-2 transition-colors duration-150 hover:text-red-700 hover:underline"
            >
              {messages.hospital.dashboard.stockManage}
            </Link>
          </div>

          <div className="mt-4">
            {inventoryQuery.isLoading ? (
              <div className="flex flex-col gap-2">
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-full" />
              </div>
            ) : inventoryQuery.isError ? (
              <div className="flex flex-col items-start gap-3">
                <p className="text-sm text-slate-600">
                  {messages.hospital.dashboard.stockLoadError}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  className="h-11"
                  onClick={() => void inventoryQuery.refetch()}
                >
                  <RefreshCw aria-hidden className="mr-2 size-4" />
                  {messages.hospital.requests.listRetry}
                </Button>
              </div>
            ) : !inventoryQuery.data || inventoryQuery.data.length === 0 ? (
              <p className="rounded-lg bg-slate-50 px-4 py-6 text-sm text-slate-600">
                {messages.hospital.dashboard.stockEmpty}
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {inventoryQuery.data.map((item) => {
                  const alert =
                    item.status === "critical" || item.status === "empty";
                  return (
                    <li
                      key={item.blood_type}
                      className={cn(
                        "grid grid-cols-[3.5rem_3rem_minmax(0,1fr)] items-center gap-3 py-2.5 first:pt-0 last:pb-0",
                        alert && "rounded-lg bg-red-50 px-2",
                      )}
                    >
                      <div className="flex w-14 justify-start">
                        <BloodTypeBadge type={item.blood_type} size="sm" />
                      </div>
                      <span className="w-12 text-right tabular-nums text-sm font-semibold text-slate-900">
                        {item.units_available}
                      </span>
                      <div className="flex justify-end">
                        <InventoryStatusBadge status={item.status} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      </div>
    </section>
  );
}

function StatTile({
  label,
  value,
  loading,
  Icon,
  enterDelayMs = 0,
}: {
  label: string;
  value: number | undefined;
  loading: boolean;
  Icon: LucideIcon;
  enterDelayMs?: number;
}) {
  return (
    <div
      className={cn(
        "rounded-xl bg-white p-4 ring-1 ring-slate-200",
        !loading && "hospital-fade-in",
      )}
      style={
        !loading ? { animationDelay: `${enterDelayMs}ms` } : undefined
      }
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-slate-600">{label}</p>
        <span
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-600"
          aria-hidden
        >
          <Icon className="size-4" />
        </span>
      </div>
      {loading ? (
        <Skeleton className="mt-2 h-8 w-16" />
      ) : (
        <p className="mt-1 text-3xl font-bold tabular-nums text-slate-900">
          {value ?? 0}
        </p>
      )}
    </div>
  );
}
