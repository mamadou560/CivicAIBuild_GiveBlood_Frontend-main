"use client";

import { Droplet, RefreshCw } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { BLOOD_TYPES, type BloodType } from "@/lib/constants/blood-types";
import { messages } from "@/lib/i18n/messages";
import { donorKeys, useBloodGroupStats } from "@/lib/queries/donor";
import type { BloodGroupStat } from "@/lib/supabase/blood-group-stats";
import { cardDelayStyle, cardMotionClass } from "./card-motion";
import { EmptyState } from "@/components/shared/query-states";

/** Featured types shown individually; remaining types roll into Others. */
const PRIMARY_ORDER = ["O+", "A+", "B+", "AB+", "O-"] as const satisfies readonly BloodType[];

/**
 * Chart colors from the design reference (legend).
 * Note: DS single-red rule applies to BloodTypeBadge identity chips;
 * this distribution chart uses distinct segment colors for readability.
 */
const SEGMENT_COLORS: Record<(typeof PRIMARY_ORDER)[number] | "others", string> = {
  "O+": "#A61B1B",
  "A+": "#A3A12A", // muted gold / olive
  "B+": "#38BDF8", // sky blue
  "AB+": "#8B8CF5", // soft indigo / periwinkle
  "O-": "#F97316", // vibrant orange
  others: "#94A3B8", // medium gray
};

type DisplaySegment = {
  key: string;
  label: string;
  count: number;
  percent: number;
  color: string;
};

export function BloodGroupStatsCard() {
  const queryClient = useQueryClient();
  const { data, isPending, isError, isFetching } = useBloodGroupStats();

  const segments = data ? buildDisplaySegments(data) : [];
  const total = segments.reduce((sum, row) => sum + row.count, 0);

  return (
    <section
      className={cardMotionClass("flex h-full flex-col p-4 sm:p-5")}
      style={cardDelayStyle(200)}
      aria-labelledby="blood-group-stats-title"
    >
      <h2
        id="blood-group-stats-title"
        className="text-lg font-semibold text-foreground"
      >
        {messages.dashboard.bloodGroupTitle}
      </h2>

      {isPending ? (
        <div className="mt-4 flex items-center gap-4">
          <Skeleton className="size-28 shrink-0 rounded-full" />
          <div className="flex flex-1 flex-col gap-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-4 w-full" />
            ))}
          </div>
        </div>
      ) : isError ? (
        <div className="mt-4 flex flex-1 flex-col items-center justify-center gap-3 py-4 text-center">
          <p className="text-sm text-muted-foreground">
            {messages.dashboard.bloodGroupError}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-11"
            disabled={isFetching}
            onClick={() =>
              queryClient.invalidateQueries({
                queryKey: donorKeys.bloodGroupStats,
              })
            }
          >
            <RefreshCw aria-hidden className="mr-2 size-4" />
            {messages.dashboard.bloodGroupRetry}
          </Button>
        </div>
      ) : total === 0 ? (
        <EmptyState
          className="mt-4"
          preview="donut"
          icon={<Droplet aria-hidden className="size-5" />}
          title={messages.pages.empty.bloodGroupTitle}
          message={messages.pages.empty.bloodGroupBody}
        />
      ) : (
        <div className="mt-4 flex flex-1 items-center gap-4">
          <BloodGroupDonut segments={segments} total={total} />
          <ul className="flex min-w-0 flex-1 flex-col gap-2">
            {segments.map((segment) => (
              <li
                key={segment.key}
                className="flex items-center gap-2 text-sm text-slate-700"
              >
                <span
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: segment.color }}
                  aria-hidden
                />
                <span className="min-w-0 truncate font-semibold text-foreground">
                  {segment.label}
                </span>
                <span className="ml-auto shrink-0 tabular-nums text-slate-600">
                  {messages.dashboard.bloodGroupLegendStat(
                    segment.percent,
                    segment.count,
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function buildDisplaySegments(rows: BloodGroupStat[]): DisplaySegment[] {
  const byCode = new Map(rows.map((row) => [row.code, row]));
  const primaryKeys = new Set<string>(PRIMARY_ORDER);
  const segments: DisplaySegment[] = [];

  for (const code of PRIMARY_ORDER) {
    const row = byCode.get(code);
    const count = row?.donor_count ?? 0;
    if (count <= 0) continue;
    segments.push({
      key: code,
      label: code,
      count,
      percent: 0,
      color: SEGMENT_COLORS[code],
    });
  }

  let othersCount = 0;
  for (const code of BLOOD_TYPES) {
    if (primaryKeys.has(code)) continue;
    othersCount += byCode.get(code)?.donor_count ?? 0;
  }

  if (othersCount > 0) {
    segments.push({
      key: "others",
      label: messages.dashboard.bloodGroupOthers,
      count: othersCount,
      percent: 0,
      color: SEGMENT_COLORS.others,
    });
  }

  const total = segments.reduce((sum, row) => sum + row.count, 0);
  if (total === 0) return [];

  return segments.map((segment) => ({
    ...segment,
    percent: Math.round((segment.count / total) * 100),
  }));
}

function BloodGroupDonut({
  segments,
  total,
}: {
  segments: DisplaySegment[];
  total: number;
}) {
  const size = 120;
  const strokeWidth = 28;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const cx = size / 2;
  const cy = size / 2;

  const arcs = segments.map((segment, index) => {
    const length = (segment.count / total) * circumference;
    const dashOffset = -segments
      .slice(0, index)
      .reduce((sum, item) => sum + (item.count / total) * circumference, 0);
    return { segment, length, dashOffset };
  });

  return (
    <div
      role="img"
      aria-label={messages.dashboard.bloodGroupChartAria}
      className="shrink-0"
    >
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="size-28"
        aria-hidden
      >
        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill="none"
          className="stroke-slate-100"
          strokeWidth={strokeWidth}
        />
        {arcs.map(({ segment, length, dashOffset }) => (
          <circle
            key={segment.key}
            cx={cx}
            cy={cy}
            r={radius}
            fill="none"
            stroke={segment.color}
            strokeWidth={strokeWidth}
            strokeDasharray={`${length} ${circumference - length}`}
            strokeDashoffset={dashOffset}
            strokeLinecap="butt"
            transform={`rotate(-90 ${cx} ${cy})`}
          />
        ))}
      </svg>
    </div>
  );
}
