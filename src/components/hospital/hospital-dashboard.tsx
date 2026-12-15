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

import { UrgencyBadge } from "@/components/badges";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useStaffAuth } from "@/lib/auth/staff-auth-context";
import { messages } from "@/lib/i18n/messages";
import { fetchHospitalTodayStats } from "@/lib/supabase/staff-dashboard";
import {
  listStaffInventory,
  type InventoryStatus,
  type StaffInventoryItem,
} from "@/lib/supabase/staff-inventory";
import {
  listStaffBloodRequests,
  type StaffBloodRequest,
  type StaffBloodRequestListItem,
} from "@/lib/supabase/staff-requests";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/shared/query-states";
import { PackageOpen } from "lucide-react";

const cardClass = "rounded-xl border border-border bg-card shadow-sm";

const secondaryActionClass =
  "h-11 border-border bg-card text-primary hover:bg-primary-subtle hover:text-primary-hover";

const primaryActionClass = cn(
  buttonVariants({ variant: "default" }),
  "inline-flex h-11 items-center gap-2",
);

const STOCK_RAIL: Record<InventoryStatus, string> = {
  ok: "border-l-success",
  low: "border-l-warning",
  critical: "border-l-emergency",
  empty: "border-l-border",
};

const STOCK_TEXT: Record<InventoryStatus, string> = {
  ok: "text-success",
  low: "text-warning",
  critical: "text-emergency",
  empty: "text-muted-foreground",
};

const REQUEST_RAIL: Record<StaffBloodRequest["urgency"], string> = {
  critical: "border-l-emergency",
  urgent: "border-l-warning",
  routine: "border-l-border",
};

const URGENCY_RANK: Record<StaffBloodRequest["urgency"], number> = {
  critical: 0,
  urgent: 1,
  routine: 2,
};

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

  const activeItems = [...(activeQuery.data?.items ?? [])].sort(
    (a, b) => URGENCY_RANK[a.urgency] - URGENCY_RANK[b.urgency],
  );

  return (
    <section className="flex w-full min-w-0 flex-col gap-6">
      <header className="order-1 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold text-foreground">
            {messages.hospital.dashboard.title}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <MapPin aria-hidden className="size-3.5 shrink-0" />
              {staff.hospital.city}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock aria-hidden className="size-3.5 shrink-0" />
              {messages.hospital.dashboard.operatingHours}:{" "}
              {staff.hospital.operating_hours}
            </span>
          </div>
        </div>
        <Link
          href="/hospital/requests/new"
          className={cn(primaryActionClass, "w-full shrink-0 sm:w-fit")}
        >
          <Plus aria-hidden className="size-4" />
          {messages.hospital.dashboard.newRequestCta}
        </Link>
      </header>

      <div className="order-3 flex flex-col gap-3 lg:order-2">
        <h2 className="text-lg font-semibold text-foreground">
          {messages.hospital.dashboard.todayTitle}
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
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
      </div>

      <div className="order-2 grid grid-cols-1 items-stretch gap-4 lg:order-3 lg:grid-cols-2">
        <BloodStock
          items={inventoryQuery.data}
          loading={inventoryQuery.isLoading}
          error={inventoryQuery.isError}
          onRetry={() => void inventoryQuery.refetch()}
        />
        <ActiveRequests
          items={activeItems}
          total={activeQuery.data?.total}
          loading={activeQuery.isLoading}
          error={activeQuery.isError}
          onRetry={() => void activeQuery.refetch()}
        />
      </div>
    </section>
  );
}

function BloodStock({
  items,
  loading,
  error,
  onRetry,
}: {
  items: StaffInventoryItem[] | undefined;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
}) {
  return (
    <section className="flex min-w-0 flex-col gap-3" aria-labelledby="hospital-stock-title">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <h2 id="hospital-stock-title" className="text-lg font-semibold text-foreground">
            {messages.hospital.dashboard.stockTitle}
          </h2>
          <p className="text-sm text-muted-foreground">
            {messages.hospital.inventory.colUnits}
          </p>
        </div>
        <Link
          href="/hospital/inventory"
          className={cn(buttonVariants({ variant: "outline" }), secondaryActionClass, "w-full lg:w-fit")}
        >
          {messages.hospital.dashboard.stockManage}
        </Link>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-2 2xl:grid-cols-4">
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
        </div>
      ) : error ? (
        <div className={cn(cardClass, "flex flex-col items-start gap-3 p-4")}>
          <p className="text-sm text-muted-foreground">
            {messages.hospital.dashboard.stockLoadError}
          </p>
          <Button type="button" variant="outline" className={secondaryActionClass} onClick={onRetry}>
            <RefreshCw aria-hidden className="mr-2 size-4" />
            {messages.hospital.requests.listRetry}
          </Button>
        </div>
      ) : !items || items.length === 0 ? (
        <EmptyState
          preview="grid"
          icon={<PackageOpen aria-hidden className="size-5" />}
          title={messages.pages.empty.stockTitle}
          message={messages.pages.empty.stockBody}
          action={
            <Link
              href="/hospital/inventory"
              className={cn(buttonVariants({ variant: "outline" }), secondaryActionClass)}
            >
              {messages.pages.empty.openInventory}
            </Link>
          }
        />
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-2 2xl:grid-cols-4">
          {items.map((item) => (
            <li key={item.blood_type}>
              <article
                className={cn(
                  cardClass,
                  "flex h-full flex-col gap-1 border-l-4 p-3",
                  STOCK_RAIL[item.status],
                  "hospital-fade-in",
                )}
              >
                <p className="text-base font-semibold text-foreground">{item.blood_type}</p>
                <p className="text-2xl font-bold tabular-nums leading-none text-foreground">
                  {item.units_available}
                </p>
                <p className={cn("text-xs font-semibold", STOCK_TEXT[item.status])}>
                  {messages.hospital.inventory.statusLabel[item.status]}
                </p>
              </article>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ActiveRequests({
  items,
  total,
  loading,
  error,
  onRetry,
}: {
  items: StaffBloodRequestListItem[];
  total: number | undefined;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
}) {
  return (
    <section className="flex min-w-0 flex-col gap-3" aria-labelledby="hospital-active-title">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-center gap-2">
          <h2 id="hospital-active-title" className="text-lg font-semibold text-foreground">
            {messages.hospital.dashboard.activeTitle}
          </h2>
          {!loading && typeof total === "number" ? (
            <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-slate-100 px-2 text-sm font-semibold tabular-nums text-foreground">
              {total}
            </span>
          ) : null}
        </div>
        <Link
          href="/hospital/requests"
          className={cn(buttonVariants({ variant: "outline" }), secondaryActionClass, "w-full lg:w-fit")}
        >
          {messages.hospital.nav.requests}
        </Link>
      </div>

      {loading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
        </div>
      ) : error ? (
        <div className={cn(cardClass, "flex flex-col items-start gap-3 p-4")}>
          <p className="text-sm text-muted-foreground">
            {messages.hospital.requests.listLoadError}
          </p>
          <Button type="button" variant="outline" className={secondaryActionClass} onClick={onRetry}>
            <RefreshCw aria-hidden className="mr-2 size-4" />
            {messages.hospital.requests.listRetry}
          </Button>
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          preview="list"
          icon={<ClipboardList aria-hidden className="size-5" />}
          title={messages.pages.empty.activeTitle}
          message={messages.pages.empty.activeBody}
          action={
            <Link href="/hospital/requests/new" className={primaryActionClass}>
              {messages.hospital.dashboard.activePostCta}
            </Link>
          }
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((request) => (
            <RequestCard key={request.id} request={request} />
          ))}
        </ul>
      )}
    </section>
  );
}

function RequestCard({ request }: { request: StaffBloodRequestListItem }) {
  return (
    <li
      className={cn(
        cardClass,
        "flex flex-col gap-3 border-l-4 p-4 hospital-fade-in lg:flex-row lg:items-center lg:justify-between",
        REQUEST_RAIL[request.urgency],
      )}
    >
      <div className="flex min-w-0 flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <UrgencyBadge urgency={request.urgency} size="sm" />
          <span className="text-sm font-semibold text-foreground">
            {request.blood_type === "any"
              ? messages.hospital.requests.anyType
              : request.blood_type}
          </span>
          <span className={cn("text-xs font-semibold", requestStatusClass(request.status))}>
            {messages.hospital.requests.statusLabel[request.status]}
          </span>
        </div>
        <p className="text-sm text-muted-foreground">
          {messages.hospital.dashboard.unitsShort(
            request.units_fulfilled,
            request.units_needed,
          )}
          <span aria-hidden className="px-1.5">
            ·
          </span>
          {messages.hospital.dashboard.responsesShort(request.response_count)}
        </p>
      </div>
      <Link
        href={`/hospital/requests/${request.id}`}
        className={cn(buttonVariants({ variant: "outline" }), secondaryActionClass, "w-full lg:w-fit")}
      >
        {messages.hospital.dashboard.activeView}
      </Link>
    </li>
  );
}

function requestStatusClass(status: StaffBloodRequest["status"]) {
  if (status === "partially_fulfilled" || status === "fulfilled") return "text-success";
  if (status === "open") return "text-warning";
  return "text-muted-foreground";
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
      className={cn(cardClass, "p-4", !loading && "hospital-fade-in")}
      style={!loading ? { animationDelay: `${enterDelayMs}ms` } : undefined}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
        <span
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600"
          aria-hidden
        >
          <Icon className="size-4" />
        </span>
      </div>
      {loading ? (
        <Skeleton className="mt-2 h-8 w-16" />
      ) : (
        <p className="mt-1 text-3xl font-bold tabular-nums text-foreground">
          {value ?? 0}
        </p>
      )}
    </div>
  );
}
