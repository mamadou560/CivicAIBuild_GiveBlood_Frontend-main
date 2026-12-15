"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type { AdminStatsOverview } from "@/lib/api/admin";
import { messages } from "@/lib/i18n/messages";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/query-states";
import { BarChart3 } from "lucide-react";

const FULFILLMENT_COLORS = {
  fulfilled: "#16a34a", // green-600
  expired: "#f59e0b", // amber-500
  cancelled: "#64748b", // slate-500
} as const;

const AXIS_TICK = { fontSize: 12, fill: "var(--muted-foreground)" };

const TOOLTIP_PROPS = {
  cursor: { fill: "var(--muted)" },
  contentStyle: {
    background: "var(--popover)",
    color: "var(--popover-foreground)",
    border: "1px solid var(--border)",
    borderRadius: 12,
    boxShadow: "var(--elevation-2)",
  },
  labelStyle: { color: "var(--popover-foreground)", fontWeight: 600 },
  itemStyle: { color: "var(--popover-foreground)" },
} as const;

function ChartCard({
  title,
  description,
  children,
  summary,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  summary: string;
}) {
  return (
    <section
      className="card-accent flex min-h-72 flex-col rounded-xl bg-card p-4 shadow-sm ring-1 ring-slate-200"
      aria-label={title}
    >
      <header className="mb-3">
        <h2 className="text-base font-semibold text-slate-900">{title}</h2>
        {description ? (
          <p className="mt-0.5 text-xs text-slate-500">{description}</p>
        ) : null}
      </header>
      <div className="min-h-0 flex-1">{children}</div>
      <figcaption className="sr-only">{summary}</figcaption>
    </section>
  );
}

function EmptyChart({ message }: { message: string }) {
  return (
    <EmptyState
      className="h-full"
      preview="bars"
      icon={<BarChart3 aria-hidden className="size-5" />}
      title={messages.pages.empty.chartTitle}
      message={`${message} ${messages.pages.empty.chartBody}`}
    />
  );
}

export function AdminDashboardCharts({
  overview,
  isPending,
}: {
  overview: AdminStatsOverview | undefined;
  isPending: boolean;
}) {
  const byType = [...(overview?.donors_by_blood_type ?? [])]
    .filter((row) => row.blood_type)
    .map((row) => ({
      blood_type: row.blood_type!,
      count: row.count ?? 0,
    }))
    .sort((a, b) => b.count - a.count);

  const byCity = [...(overview?.donors_by_city ?? [])]
    .filter((row) => row.city)
    .map((row) => ({
      city: row.city!,
      count: row.count ?? 0,
    }))
    .sort((a, b) => b.count - a.count);

  const fulfillment = overview?.fulfillment_rate;
  const fulfillmentSlices = [
    {
      key: "fulfilled" as const,
      name: messages.admin.dashboard.fulfillmentFulfilled,
      value: fulfillment?.fulfilled ?? 0,
    },
    {
      key: "expired" as const,
      name: messages.admin.dashboard.fulfillmentExpired,
      value: fulfillment?.expired ?? 0,
    },
    {
      key: "cancelled" as const,
      name: messages.admin.dashboard.fulfillmentCancelled,
      value: fulfillment?.cancelled ?? 0,
    },
  ];
  const fulfillmentTotal =
    fulfillment?.total ??
    fulfillmentSlices.reduce((sum, slice) => sum + slice.value, 0);
  const fulfillmentHasData = fulfillmentSlices.some((s) => s.value > 0);

  const typeSummary = byType.length
    ? byType.map((r) => `${r.blood_type}: ${r.count}`).join(", ")
    : messages.admin.dashboard.chartEmptyBloodType;
  const citySummary = byCity.length
    ? byCity.map((r) => `${r.city}: ${r.count}`).join(", ")
    : messages.admin.dashboard.chartEmptyCity;
  const fulfillmentSummary = fulfillmentHasData
    ? fulfillmentSlices
        .map((s) => `${s.name}: ${s.value}`)
        .concat(
          messages.admin.dashboard.fulfillmentTotalLabel(fulfillmentTotal),
        )
        .join(", ")
    : messages.admin.dashboard.chartEmptyFulfillment;

  if (isPending) {
    return (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Skeleton className="h-72 w-full" />
        <Skeleton className="h-72 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <ChartCard
        title={messages.admin.dashboard.chartBloodTypeTitle}
        summary={typeSummary}
      >
        {byType.every((r) => r.count === 0) || byType.length === 0 ? (
          <EmptyChart message={messages.admin.dashboard.chartEmptyBloodType} />
        ) : (
          <ResponsiveContainer width="100%" height="100%" minHeight={220}>
            <BarChart
              data={byType}
              layout="vertical"
              margin={{ top: 8, right: 16, left: 8, bottom: 8 }}
            >
              <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" horizontal={false} />
              <XAxis type="number" allowDecimals={false} tick={AXIS_TICK} />
              <YAxis
                type="category"
                dataKey="blood_type"
                width={44}
                tick={AXIS_TICK}
              />
              <Tooltip {...TOOLTIP_PROPS} />
              <Bar
                dataKey="count"
                fill="var(--chart-1)"
                name={messages.admin.dashboard.chartDonorsSeries}
                radius={[0, 6, 6, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        )}
      </ChartCard>

      <ChartCard
        title={messages.admin.dashboard.chartCityTitle}
        description={messages.admin.dashboard.chartCityFootnote}
        summary={citySummary}
      >
        {byCity.every((r) => r.count === 0) || byCity.length === 0 ? (
          <EmptyChart message={messages.admin.dashboard.chartEmptyCity} />
        ) : (
          <ResponsiveContainer width="100%" height="100%" minHeight={220}>
            <BarChart
              data={byCity}
              margin={{ top: 8, right: 8, left: 0, bottom: 48 }}
            >
              <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="city"
                interval={0}
                angle={-35}
                textAnchor="end"
                height={60}
                tick={{ ...AXIS_TICK, fontSize: 11 }}
              />
              <YAxis allowDecimals={false} tick={AXIS_TICK} />
              <Tooltip {...TOOLTIP_PROPS} />
              <Bar
                dataKey="count"
                fill="var(--chart-1)"
                name={messages.admin.dashboard.chartDonorsSeries}
                radius={[6, 6, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        )}
      </ChartCard>

      <ChartCard
        title={messages.admin.dashboard.chartFulfillmentTitle}
        summary={fulfillmentSummary}
      >
        {!fulfillmentHasData ? (
          <EmptyChart message={messages.admin.dashboard.chartEmptyFulfillment} />
        ) : (
          <div className="relative h-full min-h-[220px]">
            <ResponsiveContainer width="100%" height="100%" minHeight={220}>
              <PieChart>
                <Pie
                  data={fulfillmentSlices}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={56}
                  outerRadius={80}
                  paddingAngle={2}
                >
                  {fulfillmentSlices.map((slice) => (
                    <Cell
                      key={slice.key}
                      fill={FULFILLMENT_COLORS[slice.key]}
                      stroke="var(--card)"
                    />
                  ))}
                </Pie>
                <Tooltip {...TOOLTIP_PROPS} />
                <Legend
                  verticalAlign="bottom"
                  formatter={(value) => (
                    <span className="text-xs text-slate-700">{value}</span>
                  )}
                />
              </PieChart>
            </ResponsiveContainer>
            <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-center text-sm font-semibold text-slate-900">
              <span>
                {fulfillmentTotal}
                <span className="mt-0.5 block text-xs font-normal text-slate-500">
                  {messages.admin.dashboard.fulfillmentCenterLabel}
                </span>
              </span>
            </p>
          </div>
        )}
      </ChartCard>
    </div>
  );
}
