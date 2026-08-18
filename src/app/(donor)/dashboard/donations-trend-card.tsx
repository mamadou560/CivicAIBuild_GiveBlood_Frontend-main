"use client";

import { ChevronDown } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";
import type { DonationRecord } from "@/lib/api/donor";
import { messages } from "@/lib/i18n/messages";
import { useDonations } from "@/lib/queries/donor";
import { cardAccentProps, cardDelayStyle, cardMotionClass } from "./card-motion";

export function DonationsTrendCard() {
  const { data, isPending, isError } = useDonations(true);

  return (
    <section
      className={cardMotionClass(
        "flex h-full flex-col rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-5",
      )}
      style={cardDelayStyle(240)}
      {...cardAccentProps("red")}
      aria-labelledby="donations-trend-title"
    >
      <div className="flex items-center justify-between gap-3">
        <h2
          id="donations-trend-title"
          className="text-lg font-semibold text-slate-900"
        >
          {messages.dashboard.donationsTrendTitle}
        </h2>
        <span className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-slate-500">
          {messages.dashboard.periodThisYear}
          <ChevronDown aria-hidden className="size-3.5 text-slate-400" />
        </span>
      </div>

      <div className="mt-4 flex-1">
        {isPending ? (
          <Skeleton className="h-44 w-full" />
        ) : isError ? (
          <p className="rounded-lg bg-slate-50 px-3 py-12 text-center text-sm text-slate-500">
            {messages.dashboard.chartEmpty}
          </p>
        ) : (
          <DonationsBarChart donations={data ?? []} />
        )}
      </div>
    </section>
  );
}

function DonationsBarChart({ donations }: { donations: DonationRecord[] }) {
  const buckets = buildTrendBuckets(donations);
  const max = Math.max(...buckets.map((b) => b.count), 0);

  if (max === 0) {
    return (
      <p className="rounded-lg bg-slate-50 px-3 py-12 text-center text-sm text-slate-500">
        {messages.dashboard.chartEmpty}
      </p>
    );
  }

  const width = 320;
  const height = 176;
  const padLeft = 28;
  const padRight = 8;
  const padTop = 12;
  const padBottom = 28;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;
  const yMax = niceYMax(max);
  const barGap = 4;
  const barWidth = Math.max(
    10,
    (chartW - barGap * (buckets.length - 1)) / buckets.length,
  );

  const gridTicks = buildGridTicks(yMax);

  return (
    <div
      role="img"
      aria-label={messages.dashboard.donationsTrendAria}
      className="w-full"
    >
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-44 w-full"
        preserveAspectRatio="xMidYMid meet"
      >
        {gridTicks.map((tick) => {
          const y = padTop + chartH - (tick / yMax) * chartH;
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={y}
                y2={y}
                className="stroke-slate-100"
                strokeWidth={1}
              />
              <text
                x={padLeft - 6}
                y={y + 3}
                textAnchor="end"
                className="fill-slate-400"
                style={{ fontSize: 9 }}
              >
                {tick}
              </text>
            </g>
          );
        })}

        {buckets.map((bucket, index) => {
          const barH = (bucket.count / yMax) * chartH;
          const x = padLeft + index * (barWidth + barGap);
          const y = padTop + chartH - barH;
          const radius = Math.min(6, barWidth / 2);
          const trackH = chartH;
          const trackY = padTop;
          const trackRadius = Math.min(6, barWidth / 2);

          return (
            <g key={bucket.key}>
              {/* Placeholder track so every month shows a bar, even at 0 */}
              <path
                d={roundedTopBar(x, trackY, barWidth, trackH, trackRadius)}
                className={
                  bucket.isFuture ? "fill-slate-50" : "fill-slate-100"
                }
              />
              {bucket.count > 0 ? (
                <path
                  d={roundedTopBar(x, y, barWidth, barH, radius)}
                  className="fill-red-600"
                />
              ) : null}
              <text
                x={x + barWidth / 2}
                y={height - 8}
                textAnchor="middle"
                className={
                  bucket.isFuture ? "fill-slate-300" : "fill-slate-500"
                }
                style={{ fontSize: 10 }}
              >
                {bucket.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/** All 12 months for the current calendar year. */
function buildTrendBuckets(donations: DonationRecord[]) {
  const now = new Date();
  const year = now.getFullYear();
  const currentMonth = now.getMonth();
  const buckets: {
    key: string;
    label: string;
    count: number;
    isFuture: boolean;
  }[] = [];

  for (let month = 0; month < 12; month++) {
    const d = new Date(year, month, 1);
    const key = `${year}-${String(month + 1).padStart(2, "0")}`;
    buckets.push({
      key,
      label: d.toLocaleDateString(undefined, { month: "short" }),
      count: 0,
      isFuture: month > currentMonth,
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

function niceYMax(max: number): number {
  if (max <= 5) return 5;
  if (max <= 10) return 10;
  return Math.ceil(max / 5) * 5;
}

function buildGridTicks(yMax: number): number[] {
  const step = yMax <= 5 ? 1 : yMax <= 10 ? 2 : yMax / 5;
  const ticks: number[] = [];
  for (let value = 0; value <= yMax; value += step) {
    ticks.push(value);
  }
  return ticks;
}

/** Bar with rounded top corners only. */
function roundedTopBar(
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): string {
  if (height <= 0) {
    return `M ${x} ${y} H ${x + width} V ${y} Z`;
  }
  const r = Math.min(radius, height, width / 2);
  const bottom = y + height;
  return [
    `M ${x} ${bottom}`,
    `L ${x} ${y + r}`,
    `Q ${x} ${y} ${x + r} ${y}`,
    `L ${x + width - r} ${y}`,
    `Q ${x + width} ${y} ${x + width} ${y + r}`,
    `L ${x + width} ${bottom}`,
    "Z",
  ].join(" ");
}
