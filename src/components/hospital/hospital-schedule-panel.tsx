"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";

import {
  BloodTypeBadge,
  ResponseStatusBadge,
  UrgencyBadge,
  VerificationBadge,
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
  listStaffScheduleToday,
  type ScheduleBucket,
  type StaffScheduleItem,
} from "@/lib/supabase/staff-schedule";
import { cn } from "@/lib/utils";

const BUCKETS: {
  key: ScheduleBucket;
  title: string;
  empty: string;
}[] = [
  {
    key: "expected",
    title: messages.hospital.schedule.expectedTitle,
    empty: messages.hospital.schedule.expectedEmpty,
  },
  {
    key: "on_site",
    title: messages.hospital.schedule.onSiteTitle,
    empty: messages.hospital.schedule.onSiteEmpty,
  },
  {
    key: "completed",
    title: messages.hospital.schedule.completedTitle,
    empty: messages.hospital.schedule.completedEmpty,
  },
];

export function HospitalSchedulePanel() {
  const { staff } = useStaffAuth();
  const hospitalId = staff?.hospital_id;

  const query = useQuery({
    queryKey: ["hospital", "schedule", "today", hospitalId],
    enabled: hospitalId != null,
    queryFn: () => listStaffScheduleToday(hospitalId!),
    refetchInterval: 15_000,
    refetchIntervalInBackground: false,
  });

  const items = query.data ?? [];
  const byBucket = (key: ScheduleBucket) =>
    items.filter((item) => item.bucket === key);

  return (
    <section className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 md:text-3xl">
            {messages.hospital.schedule.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {messages.hospital.schedule.description}
          </p>
        </div>
        {query.isError ? null : (
          <Button
            type="button"
            variant="outline"
            className="h-11 shrink-0"
            disabled={query.isFetching}
            onClick={() => void query.refetch()}
          >
            <RefreshCw
              aria-hidden
              className={cn("mr-2 size-4", query.isFetching && "animate-spin")}
            />
            {messages.hospital.schedule.refresh}
          </Button>
        )}
      </header>

      {query.isLoading ? (
        <div className="flex flex-col gap-4">
          <Skeleton className="h-40 w-full rounded-xl" />
          <Skeleton className="h-40 w-full rounded-xl" />
        </div>
      ) : query.isError ? (
        <div className="flex flex-col items-start gap-3 rounded-xl bg-white p-6 ring-1 ring-slate-200">
          <p className="text-sm text-slate-700">
            {messages.hospital.schedule.loadError}
          </p>
          <Button
            type="button"
            variant="outline"
            className="h-11"
            onClick={() => void query.refetch()}
          >
            <RefreshCw aria-hidden className="mr-2 size-4" />
            {messages.hospital.schedule.retry}
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {items.length === 0 ? (
            <p className="rounded-xl bg-white px-4 py-6 text-center text-sm text-slate-600 ring-1 ring-slate-200">
              {messages.hospital.schedule.emptyAll}
            </p>
          ) : null}
          {BUCKETS.map(({ key, title, empty }) => {
            const rows = byBucket(key);
            if (items.length === 0) return null;
            return (
              <section
                key={key}
                className="overflow-hidden rounded-xl bg-white ring-1 ring-slate-200"
              >
                <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                  <h2 className="text-sm font-semibold text-slate-900">
                    {title}
                  </h2>
                  <span className="text-xs font-medium text-slate-500">
                    {rows.length}
                  </span>
                </div>

                {rows.length === 0 ? (
                  <p className="px-4 py-6 text-sm text-slate-600">{empty}</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead>
                          {messages.hospital.schedule.colDonor}
                        </TableHead>
                        <TableHead>
                          {messages.hospital.schedule.colBloodType}
                        </TableHead>
                        <TableHead>
                          {messages.hospital.schedule.colVerified}
                        </TableHead>
                        <TableHead>
                          {messages.hospital.schedule.colStatus}
                        </TableHead>
                        <TableHead>
                          {messages.hospital.schedule.colRequest}
                        </TableHead>
                        <TableHead>
                          {messages.hospital.schedule.colTime}
                        </TableHead>
                        <TableHead className="text-right">
                          {messages.hospital.schedule.viewRequest}
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {rows.map((item) => (
                        <ScheduleRow key={item.response_id} item={item} />
                      ))}
                    </TableBody>
                  </Table>
                )}
              </section>
            );
          })}
        </div>
      )}
    </section>
  );
}

function ScheduleRow({ item }: { item: StaffScheduleItem }) {
  const time =
    item.bucket === "completed"
      ? item.donated_at
      : item.bucket === "on_site"
        ? item.arrived_at
        : item.responded_at;

  return (
    <TableRow>
      <TableCell className="font-medium text-slate-900">
        {item.donor_name}
      </TableCell>
      <TableCell>
        <BloodTypeBadge type={item.donor_blood_type} size="sm" />
      </TableCell>
      <TableCell>
        <VerificationBadge verified={item.donor_is_verified} />
      </TableCell>
      <TableCell>
        <ResponseStatusBadge status={item.display_status} />
      </TableCell>
      <TableCell>
        <div className="flex flex-wrap items-center gap-2">
          <UrgencyBadge urgency={item.request_urgency} />
          {item.request_blood_type === "any" ? (
            <span className="text-sm text-slate-700">Any type</span>
          ) : (
            <BloodTypeBadge type={item.request_blood_type} size="sm" />
          )}
          <span className="text-xs text-slate-500">
            {messages.hospital.schedule.unitsNeeded(item.request_units_needed)}
          </span>
        </div>
      </TableCell>
      <TableCell className="text-slate-700">
        {time ? formatTime(time) : "—"}
      </TableCell>
      <TableCell className="text-right">
        <Link
          href={`/hospital/requests/${item.blood_request_id}`}
          className={cn(buttonVariants({ variant: "outline", size: "sm" }), "h-11")}
        >
          {messages.hospital.schedule.viewRequest}
        </Link>
      </TableCell>
    </TableRow>
  );
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  });
}
