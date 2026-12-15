"use client";

import Link from "next/link";
import { ChevronRight, HeartPulse, History } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";
import type { DonationRecord, Donor } from "@/lib/api/donor";
import { messages } from "@/lib/i18n/messages";
import { useDonations } from "@/lib/queries/donor";
import { cn } from "@/lib/utils";
import { cardDelayStyle, cardMotionClass } from "./card-motion";
import { EmptyState, ErrorState } from "@/components/shared/query-states";

const ML_PER_DONATION = 450;
const LIVES_PER_DONATION = 3;

export interface DonationOverviewCardProps {
  donor: Donor;
}

export function DonationOverviewCard({ donor }: DonationOverviewCardProps) {
  const { data, isPending, isError, refetch } = useDonations(true);
  const total = donor.total_donations ?? 0;
  const totalMlDisplay = `${(total * ML_PER_DONATION).toLocaleString()} ml`;
  const livesDisplay = String(total * LIVES_PER_DONATION);

  return (
    <section
      className={cardMotionClass("flex h-full flex-col p-4 sm:p-5")}
      style={cardDelayStyle(120)}
      aria-labelledby="donation-overview-title"
    >
      <div className="flex items-center justify-between gap-3">
        <h2
          id="donation-overview-title"
          className="text-lg font-semibold text-foreground"
        >
          {messages.dashboard.donationOverviewTitle}
        </h2>
        <span className="shrink-0 text-sm font-medium text-muted-foreground">
          {messages.dashboard.periodThisYear}
        </span>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-3">
        <StatTile
          label={messages.dashboard.totalDonationsLabel}
          value={String(total)}
          emphasize
        />
        <StatTile
          label={messages.dashboard.totalMlLabel}
          value={totalMlDisplay}
        />
        <StatTile
          label={messages.dashboard.livesImpactedLabel}
          value={livesDisplay}
        />
      </div>

      <div className="mt-5 flex-1">
        {isPending ? (
          <Skeleton className="h-36 w-full" />
        ) : isError ? (
          <ErrorState onRetry={() => void refetch()} />
        ) : (
          <DonationYearChart donations={data ?? []} />
        )}
      </div>

      <Link
        href="/profile"
        className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-medium text-primary transition-colors hover:bg-primary-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <History aria-hidden className="size-4" />
        <span className="flex-1 text-left">
          {messages.dashboard.viewDonationHistory}
        </span>
        <ChevronRight aria-hidden className="size-4" />
      </Link>
    </section>
  );
}

function StatTile({
  label,
  value,
  emphasize = false,
}: {
  label: string;
  value: string;
  emphasize?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1 text-center">
      <span
        className={cn(
          "font-bold tabular-nums text-foreground",
          emphasize ? "text-2xl text-foreground" : "text-xl text-foreground",
        )}
      >
        {value}
      </span>
      <span className="text-[11px] leading-tight font-medium text-slate-500">
        {label}
      </span>
    </div>
  );
}

function DonationYearChart({ donations }: { donations: DonationRecord[] }) {
  const buckets = buildYearBuckets(donations);
  const max = Math.max(...buckets.map((b) => b.count), 0);
  const hasData = max > 0;

  if (!hasData) {
    return (
      <EmptyState
        className="h-full"
        preview="bars"
        icon={<HeartPulse aria-hidden className="size-5" />}
        title={messages.pages.empty.donationsChartTitle}
        message={messages.pages.empty.donationsChartBody}
      />
    );
  }

  const width = 320;
  const height = 140;
  const padX = 12;
  const padTop = 16;
  const padBottom = 28;
  const chartW = width - padX * 2;
  const chartH = height - padTop - padBottom;
  const yMax = Math.max(max, 1);

  const points = buckets.map((bucket, index) => {
    const x =
      buckets.length === 1
        ? padX + chartW / 2
        : padX + (index / (buckets.length - 1)) * chartW;
    const y = padTop + chartH - (bucket.count / yMax) * chartH;
    return { ...bucket, x, y };
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padTop + chartH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + chartH).toFixed(1)} Z`;

  const gridTicks = [0, 1, 2, 3].filter((t) => t <= yMax || t === 0);

  return (
    <div
      role="img"
      aria-label={messages.dashboard.chartAriaLabel}
      className="w-full"
    >
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-36 w-full"
        preserveAspectRatio="xMidYMid meet"
      >
        {gridTicks.map((tick) => {
          const y = padTop + chartH - (tick / yMax) * chartH;
          return (
            <g key={tick}>
              <line
                x1={padX}
                x2={width - padX}
                y1={y}
                y2={y}
                className="stroke-slate-100"
                strokeWidth={1}
              />
              <text
                x={2}
                y={y + 3}
                className="fill-slate-400"
                style={{ fontSize: 9 }}
              >
                {tick}
              </text>
            </g>
          );
        })}
        <path d={areaPath} className="fill-primary/10" />
        <path
          d={linePath}
          fill="none"
          className="stroke-primary"
          strokeWidth={2.5}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {points.map((point) => (
          <g key={point.key}>
            <circle
              cx={point.x}
              cy={point.y}
              r={4}
              className="fill-card stroke-primary"
              strokeWidth={2}
            />
            <text
              x={point.x}
              y={height - 8}
              textAnchor="middle"
              className="fill-slate-500"
              style={{ fontSize: 10 }}
            >
              {point.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

/** Jan through current month for the current calendar year. */
function buildYearBuckets(donations: DonationRecord[]) {
  const now = new Date();
  const year = now.getFullYear();
  const currentMonth = now.getMonth();
  const buckets: { key: string; label: string; count: number }[] = [];

  for (let month = 0; month <= currentMonth; month++) {
    const d = new Date(year, month, 1);
    const key = `${year}-${String(month + 1).padStart(2, "0")}`;
    buckets.push({
      key,
      label: d.toLocaleDateString(undefined, { month: "short" }),
      count: 0,
    });
  }

  const index = new Map(buckets.map((b, i) => [b.key, i]));
  for (const donation of donations) {
    if (!donation.donated_at) continue;
    const date = new Date(donation.donated_at);
    if (Number.isNaN(date.getTime())) continue;
    if (date.getFullYear() !== year) continue;
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    const i = index.get(key);
    if (i != null) buckets[i].count += 1;
  }

  return buckets;
}
