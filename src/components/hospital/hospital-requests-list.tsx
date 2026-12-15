"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Plus, RefreshCw } from "lucide-react";

import { UrgencyBadge } from "@/components/badges";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useStaffAuth } from "@/lib/auth/staff-auth-context";
import { messages } from "@/lib/i18n/messages";
import {
  listStaffBloodRequests,
  type StaffBloodRequest,
  type StaffBloodRequestListItem,
  type StaffRequestListFilter,
} from "@/lib/supabase/staff-requests";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/shared/query-states";
import { ClipboardList } from "lucide-react";

const FILTERS: { value: StaffRequestListFilter; label: string }[] = [
  { value: "active", label: messages.hospital.requests.filterActive },
  { value: "open", label: messages.hospital.requests.statusLabel.open },
  {
    value: "partially_fulfilled",
    label: messages.hospital.requests.statusLabel.partially_fulfilled,
  },
  {
    value: "fulfilled",
    label: messages.hospital.requests.statusLabel.fulfilled,
  },
  {
    value: "cancelled",
    label: messages.hospital.requests.statusLabel.cancelled,
  },
  { value: "expired", label: messages.hospital.requests.statusLabel.expired },
  { value: "all", label: messages.hospital.requests.filterAll },
];

const PER_PAGE = 20;

const cardClass = "rounded-xl border border-border bg-card shadow-sm";

const secondaryActionClass =
  "h-11 border-border bg-card text-primary hover:bg-primary-subtle hover:text-primary-hover";

const primaryActionClass = cn(
  buttonVariants({ variant: "default" }),
  "inline-flex h-11 items-center gap-2",
);

const REQUEST_RAIL: Record<StaffBloodRequest["urgency"], string> = {
  critical: "border-l-emergency",
  urgent: "border-l-warning",
  routine: "border-l-border",
};

export function HospitalRequestsList() {
  const { staff } = useStaffAuth();
  const [filter, setFilter] = React.useState<StaffRequestListFilter>("active");
  const [page, setPage] = React.useState(1);

  const selectFilter = (next: StaffRequestListFilter) => {
    setFilter(next);
    setPage(1);
  };

  const query = useQuery({
    queryKey: ["hospital", "requests", staff?.hospital_id, filter, page],
    queryFn: () =>
      listStaffBloodRequests({
        hospitalId: staff!.hospital_id,
        filter,
        page,
        perPage: PER_PAGE,
      }),
    enabled: Boolean(staff?.hospital_id),
  });

  const totalPages = Math.max(
    1,
    Math.ceil((query.data?.total ?? 0) / PER_PAGE),
  );

  return (
    <section className="flex w-full min-w-0 flex-col gap-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold text-foreground">
            {messages.hospital.requests.title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {messages.hospital.requests.description}
          </p>
        </div>
        <Link
          href="/hospital/requests/new"
          className={cn(primaryActionClass, "w-full shrink-0 sm:w-fit")}
        >
          <Plus aria-hidden className="size-4" />
          {messages.hospital.requests.newCta}
        </Link>
      </header>

      <div
        role="group"
        aria-label={messages.hospital.requests.filterLabel}
        className="flex flex-wrap gap-2"
      >
        {FILTERS.map((item) => {
          const active = filter === item.value;
          return (
            <button
              key={item.value}
              type="button"
              aria-pressed={active}
              onClick={() => selectFilter(item.value)}
              className={cn(
                "inline-flex h-11 items-center rounded-lg border px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                active
                  ? "border-primary bg-primary-subtle text-primary"
                  : "border-border bg-card text-foreground hover:bg-primary-subtle",
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {query.isLoading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-28 w-full rounded-xl" />
          <Skeleton className="h-28 w-full rounded-xl" />
          <Skeleton className="h-28 w-full rounded-xl" />
        </div>
      ) : query.isError ? (
        <div className={cn(cardClass, "flex flex-col items-start gap-3 p-4 sm:p-6")}>
          <p className="text-sm text-muted-foreground">
            {messages.hospital.requests.listLoadError}
          </p>
          <p className="text-xs text-muted-foreground">
            {query.error instanceof Error ? query.error.message : null}
          </p>
          <Button
            type="button"
            variant="outline"
            className={secondaryActionClass}
            onClick={() => void query.refetch()}
          >
            <RefreshCw aria-hidden className="mr-2 size-4" />
            {messages.hospital.requests.listRetry}
          </Button>
        </div>
      ) : !query.data || query.data.items.length === 0 ? (
        <EmptyState
          preview="list"
          icon={<ClipboardList aria-hidden className="size-5" />}
          title={filter === "active" ? messages.pages.empty.activeTitle : messages.pages.empty.requestsTitle}
          message={
            filter === "active"
              ? messages.pages.empty.activeBody
              : messages.hospital.requests.listEmpty
          }
          action={
            filter === "active" ? (
              <Link href="/hospital/requests/new" className={primaryActionClass}>
                {messages.hospital.requests.newCta}
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="flex min-w-0 flex-col gap-3">
          <ul className="flex flex-col gap-3">
            {query.data.items.map((request) => (
              <RequestCard key={request.id} request={request} />
            ))}
          </ul>

          <div className={cn(cardClass, "flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between")}>
            <p className="text-sm text-muted-foreground">
              {messages.hospital.requests.pageOf(page, totalPages)}
              {query.isFetching ? (
                <Loader2
                  aria-hidden
                  className="ml-2 inline size-3.5 animate-spin text-muted-foreground"
                />
              ) : null}
            </p>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                className={cn(secondaryActionClass, "flex-1 sm:flex-none")}
                disabled={page <= 1 || query.isFetching}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                {messages.hospital.requests.prevPage}
              </Button>
              <Button
                type="button"
                variant="outline"
                className={cn(secondaryActionClass, "flex-1 sm:flex-none")}
                disabled={page >= totalPages || query.isFetching}
                onClick={() => setPage((p) => p + 1)}
              >
                {messages.hospital.requests.nextPage}
              </Button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function RequestCard({ request }: { request: StaffBloodRequestListItem }) {
  return (
    <li
      className={cn(
        cardClass,
        "flex flex-col gap-3 border-l-4 p-4 lg:flex-row lg:items-center lg:justify-between",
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
        <p className="text-sm text-muted-foreground">
          {formatPostedAt(request.created_at)}
        </p>
      </div>
      <Link
        href={`/hospital/requests/${request.id}`}
        className={cn(
          buttonVariants({ variant: "outline" }),
          secondaryActionClass,
          "w-full lg:w-fit",
        )}
      >
        {messages.hospital.requests.viewAction}
      </Link>
    </li>
  );
}

function requestStatusClass(status: StaffBloodRequest["status"]) {
  if (status === "partially_fulfilled" || status === "fulfilled") return "text-success";
  if (status === "open") return "text-warning";
  return "text-muted-foreground";
}

function formatPostedAt(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return iso;
  const mins = Math.max(0, Math.floor((Date.now() - then) / 60_000));
  if (mins < 1) return messages.request.postedJustNow;
  if (mins < 60) return messages.request.postedMinutesAgo(mins);
  const hours = Math.floor(mins / 60);
  if (hours < 48) return messages.request.postedHoursAgo(hours);
  return messages.request.postedDaysAgo(Math.floor(hours / 24));
}
