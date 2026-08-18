"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Plus, RefreshCw } from "lucide-react";

import {
  BloodTypeBadge,
  RequestStatusBadge,
  UrgencyBadge,
} from "@/components/badges";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useStaffAuth } from "@/lib/auth/staff-auth-context";
import { messages } from "@/lib/i18n/messages";
import {
  listStaffBloodRequests,
  type StaffRequestListFilter,
} from "@/lib/supabase/staff-requests";
import { cn } from "@/lib/utils";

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
    <section className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold text-slate-900 md:text-3xl">
            {messages.hospital.requests.title}
          </h1>
          <p className="text-sm text-slate-600">
            {messages.hospital.requests.description}
          </p>
        </div>
        <Link
          href="/hospital/requests/new"
          className={cn(
            buttonVariants({ variant: "default" }),
            "inline-flex h-11 w-fit items-center gap-2",
          )}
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
                "inline-flex h-11 items-center rounded-lg px-3 text-sm font-medium ring-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500",
                active
                  ? "bg-red-600 text-white ring-red-600"
                  : "bg-white text-slate-700 ring-slate-200 hover:bg-slate-50",
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {query.isLoading ? (
        <div className="rounded-xl bg-white p-4 ring-1 ring-slate-200">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="mt-3 h-12 w-full" />
          <Skeleton className="mt-2 h-12 w-full" />
          <Skeleton className="mt-2 h-12 w-full" />
        </div>
      ) : query.isError ? (
        <div className="flex flex-col items-start gap-3 rounded-xl bg-white p-6 ring-1 ring-slate-200">
          <p className="text-sm text-slate-700">
            {messages.hospital.requests.listLoadError}
          </p>
          <p className="text-xs text-slate-500">
            {query.error instanceof Error ? query.error.message : null}
          </p>
          <Button
            type="button"
            variant="outline"
            className="h-11"
            onClick={() => void query.refetch()}
          >
            <RefreshCw aria-hidden className="mr-2 size-4" />
            {messages.hospital.requests.listRetry}
          </Button>
        </div>
      ) : !query.data || query.data.items.length === 0 ? (
        <div className="flex flex-col items-start gap-4 rounded-xl bg-white p-6 ring-1 ring-slate-200">
          <p className="text-sm text-slate-700">
            {filter === "active"
              ? messages.hospital.requests.listEmptyActive
              : messages.hospital.requests.listEmpty}
          </p>
          {filter === "active" ? (
            <Link
              href="/hospital/requests/new"
              className={cn(
                buttonVariants({ variant: "default" }),
                "inline-flex h-11 items-center",
              )}
            >
              {messages.hospital.requests.newCta}
            </Link>
          ) : null}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl bg-white ring-1 ring-slate-200">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>{messages.hospital.requests.colPosted}</TableHead>
                <TableHead>{messages.hospital.requests.colUrgency}</TableHead>
                <TableHead>{messages.hospital.requests.colBloodType}</TableHead>
                <TableHead>{messages.hospital.requests.colUnits}</TableHead>
                <TableHead>{messages.hospital.requests.colStatus}</TableHead>
                <TableHead>{messages.hospital.requests.colResponses}</TableHead>
                <TableHead className="text-right">
                  {messages.hospital.requests.colActions}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {query.data.items.map((request) => (
                <TableRow key={request.id}>
                  <TableCell className="text-slate-700">
                    {formatPostedAt(request.created_at)}
                  </TableCell>
                  <TableCell>
                    <UrgencyBadge urgency={request.urgency} size="sm" />
                  </TableCell>
                  <TableCell>
                    {request.blood_type === "any" ? (
                      <span className="text-sm font-medium text-slate-800">
                        {messages.hospital.requests.anyType}
                      </span>
                    ) : (
                      <BloodTypeBadge type={request.blood_type} size="sm" />
                    )}
                  </TableCell>
                  <TableCell className="tabular-nums text-slate-800">
                    {request.units_fulfilled}/{request.units_needed}
                  </TableCell>
                  <TableCell>
                    <RequestStatusBadge status={request.status} />
                  </TableCell>
                  <TableCell className="tabular-nums text-slate-800">
                    {request.response_count}
                  </TableCell>
                  <TableCell className="text-right">
                    <Link
                      href={`/hospital/requests/${request.id}`}
                      className={cn(
                        buttonVariants({ variant: "outline", size: "sm" }),
                        "h-11 px-3",
                      )}
                    >
                      {messages.hospital.requests.viewAction}
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <div className="flex flex-col gap-3 border-t border-slate-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-slate-600">
              {messages.hospital.requests.pageOf(page, totalPages)}
              {query.isFetching ? (
                <Loader2
                  aria-hidden
                  className="ml-2 inline size-3.5 animate-spin text-slate-400"
                />
              ) : null}
            </p>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                className="h-11"
                disabled={page <= 1 || query.isFetching}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                {messages.hospital.requests.prevPage}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="h-11"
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
