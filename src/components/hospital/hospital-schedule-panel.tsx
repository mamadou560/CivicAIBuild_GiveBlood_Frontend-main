"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";

import { UrgencyBadge, VerificationBadge } from "@/components/badges";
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
import type { DonorResponseDisplayStatus } from "@/lib/supabase/staff-responses";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/shared/query-states";
import { CalendarClock } from "lucide-react";

const cardClass = "rounded-xl border border-border bg-card shadow-sm";

const secondaryActionClass =
  "h-11 border-border bg-card text-primary hover:bg-primary-subtle hover:text-primary-hover";

const SECTION_RAIL: Record<ScheduleBucket, string> = {
  expected: "border-l-warning",
  on_site: "border-l-success",
  completed: "border-l-success",
};

const STATUS_CLASS: Record<DonorResponseDisplayStatus, string> = {
  accepted: "bg-warning-light text-warning",
  en_route: "bg-warning-light text-warning",
  no_show: "bg-slate-100 text-muted-foreground",
  arrived: "bg-success-light text-success",
  donated: "bg-success-light text-success",
  declined: "bg-slate-100 text-muted-foreground",
  no_response: "bg-warning-light text-warning",
};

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
    <section className="flex w-full min-w-0 flex-col gap-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="page-title text-foreground">
            {messages.hospital.schedule.title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {messages.hospital.schedule.description}
          </p>
        </div>
        {query.isError ? null : (
          <Button
            type="button"
            variant="outline"
            className={cn(secondaryActionClass, "w-full shrink-0 sm:w-auto")}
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
          <Skeleton className="h-40 w-full rounded-xl" />
        </div>
      ) : query.isError ? (
        <div className={cn(cardClass, "flex flex-col items-start gap-3 p-4 sm:p-6")}>
          <p className="text-sm font-medium text-emergency">
            {messages.hospital.schedule.loadError}
          </p>
          <Button
            type="button"
            variant="outline"
            className={secondaryActionClass}
            onClick={() => void query.refetch()}
          >
            <RefreshCw aria-hidden className="mr-2 size-4" />
            {messages.hospital.schedule.retry}
          </Button>
        </div>
      ) : (
        <div className="flex min-w-0 flex-col gap-6">
          {items.length === 0 ? (
            <EmptyState
              preview="list"
              icon={<CalendarClock aria-hidden className="size-5" />}
              title={messages.pages.empty.scheduleTitle}
              message={messages.pages.empty.scheduleBody}
            />
          ) : null}
          {BUCKETS.map(({ key, title, empty }) => {
            const rows = byBucket(key);
            if (items.length === 0) return null;
            return (
              <section
                key={key}
                className={cn(
                  cardClass,
                  "min-w-0 overflow-hidden border-l-4",
                  SECTION_RAIL[key],
                )}
              >
                <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
                  <h2 className="text-lg font-semibold text-foreground">{title}</h2>
                  <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-slate-100 px-2 text-sm font-semibold tabular-nums text-foreground">
                    {rows.length}
                  </span>
                </div>

                {rows.length === 0 ? (
                  <p className="px-4 py-6 text-sm text-muted-foreground">{empty}</p>
                ) : (
                  <>
                    <ul className="flex flex-col divide-y divide-border lg:hidden">
                      {rows.map((item) => (
                        <ScheduleCard key={item.response_id} item={item} />
                      ))}
                    </ul>
                    <div className="hidden lg:block">
                      <Table>
                        <TableHeader>
                          <TableRow className="hover:bg-transparent">
                            <TableHead>{messages.hospital.schedule.colDonor}</TableHead>
                            <TableHead>{messages.hospital.schedule.colBloodType}</TableHead>
                            <TableHead>{messages.hospital.schedule.colVerified}</TableHead>
                            <TableHead>{messages.hospital.schedule.colStatus}</TableHead>
                            <TableHead>{messages.hospital.schedule.colRequest}</TableHead>
                            <TableHead>{messages.hospital.schedule.colTime}</TableHead>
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
                    </div>
                  </>
                )}
              </section>
            );
          })}
        </div>
      )}
    </section>
  );
}

function scheduleTime(item: StaffScheduleItem): string | null {
  if (item.bucket === "completed") return item.donated_at;
  if (item.bucket === "on_site") return item.arrived_at;
  return item.responded_at;
}

function ScheduleCard({ item }: { item: StaffScheduleItem }) {
  const time = scheduleTime(item);
  return (
    <li className="flex min-w-0 flex-col gap-3 px-4 py-4">
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 text-base font-semibold break-words text-foreground">
          {item.donor_name}
        </p>
        <ScheduleBloodType type={item.donor_blood_type} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <ScheduleStatus status={item.display_status} />
        <VerificationBadge verified={item.donor_is_verified} />
      </div>
      <RequestSummary item={item} />
      <p className="text-sm text-muted-foreground">
        <span className="font-medium text-foreground">
          {messages.hospital.schedule.colTime}
        </span>
        {": "}
        {time ? formatTime(time) : "—"}
      </p>
      <ViewRequestLink id={item.blood_request_id} fullWidth />
    </li>
  );
}

function ScheduleRow({ item }: { item: StaffScheduleItem }) {
  const time = scheduleTime(item);

  return (
    <TableRow className="hover:bg-slate-50">
      <TableCell className="font-medium text-foreground">
        {item.donor_name}
      </TableCell>
      <TableCell>
        <ScheduleBloodType type={item.donor_blood_type} />
      </TableCell>
      <TableCell>
        <VerificationBadge verified={item.donor_is_verified} />
      </TableCell>
      <TableCell>
        <ScheduleStatus status={item.display_status} />
      </TableCell>
      <TableCell>
        <RequestSummary item={item} />
      </TableCell>
      <TableCell className="text-muted-foreground">
        {time ? formatTime(time) : "—"}
      </TableCell>
      <TableCell className="text-right">
        <ViewRequestLink id={item.blood_request_id} />
      </TableCell>
    </TableRow>
  );
}

function RequestSummary({ item }: { item: StaffScheduleItem }) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <UrgencyBadge urgency={item.request_urgency} size="sm" />
      {item.request_blood_type === "any" ? (
        <span className="text-sm text-foreground">Any type</span>
      ) : (
        <ScheduleBloodType type={item.request_blood_type} />
      )}
      <span className="text-xs text-muted-foreground">
        {messages.hospital.schedule.unitsNeeded(item.request_units_needed)}
      </span>
    </div>
  );
}

function ScheduleBloodType({
  type,
}: {
  type: StaffScheduleItem["donor_blood_type"] | StaffScheduleItem["request_blood_type"];
}) {
  if (type === "unknown") {
    return <span className="text-sm text-muted-foreground">?</span>;
  }
  if (type === "any") {
    return <span className="text-sm text-foreground">Any type</span>;
  }
  return (
    <span className="inline-flex shrink-0 items-center rounded-full border border-border bg-card px-2.5 py-0.5 text-xs font-semibold text-foreground">
      {type}
    </span>
  );
}

function ScheduleStatus({ status }: { status: DonorResponseDisplayStatus }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold",
        STATUS_CLASS[status],
      )}
    >
      {messages.hospital.requests.responseStatus[status]}
    </span>
  );
}

function ViewRequestLink({ id, fullWidth = false }: { id: number; fullWidth?: boolean }) {
  return (
    <Link
      href={`/hospital/requests/${id}`}
      className={cn(
        buttonVariants({ variant: "outline" }),
        secondaryActionClass,
        fullWidth ? "w-full" : "w-auto",
      )}
    >
      {messages.hospital.schedule.viewRequest}
    </Link>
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
