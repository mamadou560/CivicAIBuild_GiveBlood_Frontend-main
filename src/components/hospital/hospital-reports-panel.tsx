"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { UrgencyBadge } from "@/components/badges";
import {
  AXIS_TICK,
  BAR_RADIUS,
  ChartFrame,
  GRID_STROKE,
  ProportionList,
  SERIES,
  SINGLE,
  TOOLTIP_PROPS,
} from "@/components/charts/chart-kit";
import { ErrorState } from "@/components/shared/query-states";
import { RangeSwitch, rangeOptions } from "@/components/shared/range-switch";
import { DashboardHeader } from "@/components/ui/dashboard-header";
import { Skeleton } from "@/components/ui/skeleton";
import { StatCard } from "@/components/ui/stat-card";
import { useStaffAuth } from "@/lib/auth/staff-auth-context";
import { messages } from "@/lib/i18n/messages";
import { formatDayKey } from "@/lib/reports/date-range";
import { fetchHospitalReport } from "@/lib/supabase/staff-insights";

const t = messages.pages.reports;
const c = messages.pages.common;
const RANGES = rangeOptions([7, 30, 90]);

export function HospitalReportsPanel() {
  const { staff } = useStaffAuth();
  const hospitalId = staff?.hospital_id;
  const [days, setDays] = useState(30);

  const query = useQuery({
    queryKey: ["hospital", "reports", hospitalId, days],
    enabled: hospitalId != null,
    queryFn: () => fetchHospitalReport(hospitalId!, days),
    staleTime: 60_000,
  });

  return (
    <div className="hospital-fade-in flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <DashboardHeader title={t.title} description={t.subtitle} />
        <RangeSwitch options={RANGES} value={days} onChange={(v) => v != null && setDays(v)} />
      </div>

      {query.isPending ? (
        <ReportSkeleton />
      ) : query.isError ? (
        <ErrorState onRetry={() => void query.refetch()} />
      ) : (
        <ReportBody report={query.data} />
      )}
    </div>
  );
}

function ReportBody({ report }: { report: NonNullable<Awaited<ReturnType<typeof fetchHospitalReport>>> }) {
  const daily = report.daily.map((d) => ({ ...d, label: formatDayKey(d.day) }));
  const totalDonations = report.daily.reduce((s, d) => s + d.donations, 0);

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label={t.requestsPosted} value={report.requestsPosted} hint={t.unitsRequested(report.unitsRequested)} />
        <StatCard label={t.fulfilmentRate} value={c.percent(report.fulfilmentRate)} hint={t.fulfilmentHint} />
        <StatCard
          label={t.acceptanceRate}
          value={c.percent(report.acceptanceRate)}
          hint={t.acceptanceHint(report.donorsAccepted, report.donorsAlerted)}
        />
        <StatCard
          label={t.timeToAccept}
          value={report.medianMinutesToAccept == null ? c.none : c.minutes(report.medianMinutesToAccept)}
          hint={t.timeToAcceptHint}
        />
        <StatCard label={t.donations} value={report.donationsCollected} hint={t.unitsFulfilled(report.unitsFulfilled)} />
      </div>

      <ChartFrame
        title={t.activityChart}
        summary={t.activitySummary(report.requestsPosted, totalDonations)}
        legend={[
          { label: t.seriesRequests, color: SERIES[0] },
          { label: t.seriesDonations, color: SERIES[1] },
        ]}
        table={{
          columns: [messages.pages.donations.date, t.seriesRequests, t.seriesDonations],
          rows: daily.map((d) => [d.label, d.requests, d.donations]),
        }}
        height={280}
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={daily} margin={{ top: 8, right: 8, left: -16, bottom: 0 }} barGap={2}>
            <CartesianGrid stroke={GRID_STROKE} strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="label" tick={AXIS_TICK} tickLine={false} axisLine={false} minTickGap={16} />
            <YAxis allowDecimals={false} tick={AXIS_TICK} tickLine={false} axisLine={false} />
            <Tooltip {...TOOLTIP_PROPS} />
            <Bar dataKey="requests" name={t.seriesRequests} fill={SERIES[0]} radius={BAR_RADIUS} maxBarSize={18} />
            <Bar dataKey="donations" name={t.seriesDonations} fill={SERIES[1]} radius={BAR_RADIUS} maxBarSize={18} />
          </BarChart>
        </ResponsiveContainer>
      </ChartFrame>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <ChartFrame title={t.byBloodTypeChart} height={240}>
          {report.donationsByBloodType.length === 0 ? (
            <p className="py-16 text-center text-sm text-muted-foreground">{t.emptyChart}</p>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={report.donationsByBloodType} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid stroke={GRID_STROKE} strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="bloodType" tick={AXIS_TICK} tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} tick={AXIS_TICK} tickLine={false} axisLine={false} />
                <Tooltip {...TOOLTIP_PROPS} />
                <Bar dataKey="count" name={t.seriesDonations} fill={SINGLE} radius={BAR_RADIUS} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartFrame>

        <ChartFrame title={t.outcomesChart} height={240}>
          <ProportionList
            emptyLabel={t.emptyChart}
            items={(Object.keys(report.outcomes) as (keyof typeof report.outcomes)[]).map((k) => ({
              key: k,
              label: t.outcome[k],
              value: report.outcomes[k],
            }))}
          />
        </ChartFrame>

        <ChartFrame title={t.urgencyChart} height={240}>
          <ProportionList
            emptyLabel={t.emptyChart}
            items={(["critical", "urgent", "routine"] as const).map((u) => ({
              key: u,
              label: <UrgencyBadge urgency={u} size="sm" />,
              value: report.urgencyMix[u],
            }))}
          />
        </ChartFrame>
      </div>
    </>
  );
}

function ReportSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {[0, 1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-28 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-80 rounded-2xl" />
    </div>
  );
}
