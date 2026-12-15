"use client";

import { CalendarCheck, Droplets, HeartPulse } from "lucide-react";

import { BloodTypeBadge, UrgencyBadge } from "@/components/badges";
import { DonorPage } from "@/components/donor/donor-page";
import {
  EmptyState,
  ErrorState,
  SectionCard,
} from "@/components/shared/query-states";
import { Skeleton } from "@/components/ui/skeleton";
import { StatCard } from "@/components/ui/stat-card";
import { useAuth } from "@/lib/auth/auth-context";
import type { BloodTypeWithAny } from "@/lib/constants/blood-types";
import { messages } from "@/lib/i18n/messages";
import { useDonations, useResponseHistory } from "@/lib/queries/donor";
import { formatDate } from "@/lib/reports/date-range";
import type { ResponseOutcome } from "@/lib/supabase/donor-history";
import { cn } from "@/lib/utils";

const t = messages.pages.history;

const OUTCOME_STYLE: Record<ResponseOutcome, string> = {
  donated: "bg-success-light text-success",
  arrived: "bg-success-light text-success",
  accepted: "bg-warning-light text-warning",
  declined: "bg-muted text-muted-foreground",
  no_response: "bg-muted text-muted-foreground",
};

function nextEligibleLabel(date: string | null | undefined): string {
  if (!date) return t.eligibleNow;
  return date <= new Date().toISOString().slice(0, 10)
    ? t.eligibleNow
    : formatDate(date);
}

export function HistoryView() {
  const { donor } = useAuth();
  const donations = useDonations();
  const history = useResponseHistory();

  return (
    <DonorPage title={t.title} description={t.subtitle}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard
          label={t.totalDonations}
          value={donor?.total_donations ?? 0}
        />
        <StatCard
          label={t.lastDonation}
          value={
            <span className="text-xl">
              {donor?.last_donation_date
                ? formatDate(donor.last_donation_date)
                : t.notYet}
            </span>
          }
        />
        <StatCard
          label={t.nextEligible}
          value={
            <span className="text-xl">
              {nextEligibleLabel(donor?.next_eligible_date)}
            </span>
          }
        />
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-2">
        <SectionCard title={t.donationsTitle}>
          {donations.isPending ? (
            <ListSkeleton />
          ) : donations.isError ? (
            <ErrorState onRetry={() => void donations.refetch()} />
          ) : donations.data.length === 0 ? (
            <EmptyState
              preview="bars"
              title={messages.pages.empty.donationsTitle}
              message={t.donationsEmpty}
              icon={<Droplets aria-hidden className="size-5" />}
            />
          ) : (
            <ul className="flex flex-col divide-y divide-border">
              {donations.data.map((d) => (
                <li key={d.id} className="flex items-center gap-3 py-3">
                  <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-subtle text-primary">
                    <HeartPulse aria-hidden className="size-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">
                      {d.hospital_name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDate(d.donated_at)}
                    </p>
                  </div>
                  {d.blood_type ? (
                    <BloodTypeBadge type={d.blood_type} size="sm" />
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard title={t.responsesTitle}>
          {history.isPending ? (
            <ListSkeleton />
          ) : history.isError ? (
            <ErrorState onRetry={() => void history.refetch()} />
          ) : history.data.length === 0 ? (
            <EmptyState
              preview="list"
              title={messages.pages.empty.historyTitle}
              message={t.responsesEmpty}
              icon={<CalendarCheck aria-hidden className="size-5" />}
            />
          ) : (
            <ol className="relative flex flex-col gap-4 border-l border-border pl-5">
              {history.data.map((item) => (
                <li key={item.responseId} className="relative">
                  <span
                    aria-hidden
                    className={cn(
                      "absolute top-1.5 -left-[1.6rem] size-2.5 rounded-full ring-4 ring-card",
                      item.outcome === "donated" || item.outcome === "arrived"
                        ? "bg-success"
                        : item.outcome === "accepted"
                          ? "bg-warning"
                          : "bg-slate-400",
                    )}
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <BloodTypeBadge
                      type={item.bloodType as BloodTypeWithAny}
                      size="sm"
                    />
                    <UrgencyBadge urgency={item.urgency} size="sm" />
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-0.5 text-xs font-semibold",
                        OUTCOME_STYLE[item.outcome],
                      )}
                    >
                      {t.outcome[item.outcome]}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm font-medium text-foreground">
                    {item.hospitalName}
                    <span className="font-normal text-muted-foreground">
                      {" "}
                      · {item.hospitalCity}
                    </span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {t.alerted(formatDate(item.alertedAt))} ·{" "}
                    {t.requestStatus[item.requestStatus]}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </SectionCard>
      </div>
    </DonorPage>
  );
}

function ListSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      <Skeleton className="h-12 w-full" />
      <Skeleton className="h-12 w-full" />
      <Skeleton className="h-12 w-2/3" />
    </div>
  );
}
