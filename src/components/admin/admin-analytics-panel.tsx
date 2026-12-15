"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import {
  AXIS_TICK,
  ChartFrame,
  GRID_STROKE,
  ProportionList,
  SERIES,
  TOOLTIP_PROPS,
} from "@/components/charts/chart-kit";
import { ErrorState, SectionCard } from "@/components/shared/query-states";
import { RangeSwitch, rangeOptions } from "@/components/shared/range-switch";
import { Button } from "@/components/ui/button";
import { DashboardHeader } from "@/components/ui/dashboard-header";
import { Skeleton } from "@/components/ui/skeleton";
import { StatCard } from "@/components/ui/stat-card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { messages } from "@/lib/i18n/messages";
import { downloadCsv } from "@/lib/reports/csv";
import { dayKey, formatDayKey, formatMonthKey, percent } from "@/lib/reports/date-range";
import { fetchNationalAnalytics, type NationalAnalytics } from "@/lib/supabase/admin-insights";

const t = messages.pages.analytics;
const c = messages.pages.common;
const RANGES = rangeOptions([30, 90, 365]);

export function AdminAnalyticsPanel() {
  const [days, setDays] = useState(30);

  const query = useQuery({
    queryKey: ["admin", "analytics", days],
    queryFn: () => fetchNationalAnalytics(days),
    staleTime: 60_000,
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <DashboardHeader title={t.title} description={t.subtitle} />
        <RangeSwitch options={RANGES} value={days} onChange={(v) => v != null && setDays(v)} />
      </div>

      {query.isPending ? (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-28 rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-80 rounded-2xl" />
        </div>
      ) : query.isError ? (
        <ErrorState onRetry={() => void query.refetch()} />
      ) : (
        <AnalyticsBody data={query.data} />
      )}
    </div>
  );
}

function AnalyticsBody({ data }: { data: NationalAnalytics }) {
  const fmt = data.granularity === "month" ? formatMonthKey : formatDayKey;
  const series = data.series.map((s) => ({ ...s, label: fmt(s.bucket) }));
  const stamp = dayKey(new Date());

  function exportRequests() {
    const h = t.csv;
    downloadCsv(
      `requests-${data.days}d-${stamp}.csv`,
      [h.id, h.date, t.hospital, t.region, c.bloodType, h.urgency, h.status, h.unitsNeeded, h.unitsFulfilled, h.donorsAlerted, h.donorsAccepted],
      data.requestRecords.map((r) => [
        r.id,
        dayKey(r.createdAt),
        r.hospital,
        r.region,
        r.bloodType,
        r.urgency,
        r.status,
        r.unitsNeeded,
        r.unitsFulfilled,
        r.donorsAlerted,
        r.donorsAccepted,
      ]),
    );
  }

  function exportDonations() {
    downloadCsv(
      `donations-${data.days}d-${stamp}.csv`,
      [t.csv.date, t.hospital, t.region, c.bloodType],
      data.donationRecords.map((d) => [dayKey(d.donatedAt), d.hospital, d.region, d.bloodType]),
    );
  }

  function exportCentres() {
    downloadCsv(
      `centres-${data.days}d-${stamp}.csv`,
      [t.hospital, t.region, t.requestsCol, t.fulfilmentCol, t.donationsCol],
      data.hospitals.map((h) => [h.hospital, h.region, h.requests, c.percent(h.fulfilmentRate), h.donations]),
    );
  }

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" className="h-11" onClick={exportRequests} disabled={data.requestRecords.length === 0}>
          <Download aria-hidden />
          {t.exportRequests}
        </Button>
        <Button type="button" variant="outline" className="h-11" onClick={exportDonations} disabled={data.donationRecords.length === 0}>
          <Download aria-hidden />
          {t.exportDonations}
        </Button>
        <Button type="button" variant="outline" className="h-11" onClick={exportCentres} disabled={data.hospitals.length === 0}>
          <Download aria-hidden />
          {t.exportCentres}
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label={t.newDonors} value={data.newDonors} hint={t.donorPool(data.activeDonors, data.availableDonors)} />
        <StatCard label={t.requests} value={data.requests} hint={`${t.fulfilmentRate}: ${c.percent(data.fulfilmentRate)}`} />
        <StatCard
          label={t.acceptanceRate}
          value={c.percent(data.acceptanceRate)}
          hint={`${t.timeToAccept}: ${data.medianMinutesToAccept == null ? c.none : c.minutes(data.medianMinutesToAccept)}`}
        />
        <StatCard label={t.donations} value={data.donations} hint={`${t.notifications}: ${data.notificationsSent} · ${t.notificationsHint(data.notificationsFailed)}`} />
      </div>

      <ChartFrame
        title={t.trendChart}
        summary={t.trendSummary(data.newDonors, data.requests, data.donations)}
        legend={[
          { label: t.seriesDonors, color: SERIES[0], dash: "" },
          { label: t.seriesRequests, color: SERIES[1], dash: "6 4" },
          { label: t.seriesDonations, color: SERIES[2], dash: "2 3" },
        ]}
        table={{
          columns: [t.csv.date, t.seriesDonors, t.seriesRequests, t.seriesDonations],
          rows: series.map((s) => [s.label, s.donors, s.requests, s.donations]),
        }}
        height={300}
      >
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={series} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
            <CartesianGrid stroke={GRID_STROKE} strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="label" tick={AXIS_TICK} tickLine={false} axisLine={false} minTickGap={24} />
            <YAxis allowDecimals={false} tick={AXIS_TICK} tickLine={false} axisLine={false} />
            <Tooltip {...TOOLTIP_PROPS} />
            <Line type="monotone" dataKey="donors" name={t.seriesDonors} stroke={SERIES[0]} strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
            <Line type="monotone" dataKey="requests" name={t.seriesRequests} stroke={SERIES[1]} strokeWidth={2} strokeDasharray="6 4" dot={false} activeDot={{ r: 4 }} />
            <Line type="monotone" dataKey="donations" name={t.seriesDonations} stroke={SERIES[2]} strokeWidth={2} strokeDasharray="2 3" dot={false} activeDot={{ r: 4 }} />
          </LineChart>
        </ResponsiveContainer>
      </ChartFrame>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <SectionCard title={t.bloodTypeTitle} className="xl:col-span-2">
          <SimpleTable
            columns={[c.bloodType, t.bloodTypeUnits, t.bloodTypeDonations, t.bloodTypeDonors]}
            rows={data.bloodTypes.map((b) => [b.bloodType, b.unitsRequested, b.donations, b.activeDonors])}
          />
        </SectionCard>
        <SectionCard title={t.citiesTitle}>
          <ProportionList
            emptyLabel={t.emptyChart}
            items={data.donorCities.slice(0, 10).map((d) => ({ key: d.city, label: d.city, value: d.donors }))}
          />
        </SectionCard>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <SectionCard title={t.regionsTitle}>
          <SimpleTable
            columns={[t.region, t.requestsCol, t.fulfilledCol, t.fulfilmentCol, t.donationsCol]}
            rows={data.regions.map((r) => [r.region, r.requests, r.fulfilled, c.percent(percent(r.fulfilled, r.requests)), r.donations])}
          />
        </SectionCard>
        <SectionCard title={t.hospitalsTitle}>
          <SimpleTable
            columns={[t.hospital, t.requestsCol, t.fulfilmentCol, t.donationsCol]}
            rows={data.hospitals.map((h) => [h.hospital, h.requests, c.percent(h.fulfilmentRate), h.donations])}
          />
        </SectionCard>
      </div>
    </>
  );
}

function SimpleTable({ columns, rows }: { columns: string[]; rows: (string | number)[][] }) {
  if (rows.length === 0) {
    return <p className="py-6 text-center text-sm text-muted-foreground">{t.emptyChart}</p>;
  }
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            {columns.map((col, i) => (
              <TableHead key={col} className={i === 0 ? undefined : "text-right"}>
                {col}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={String(row[0])}>
              {row.map((cell, i) => (
                <TableCell key={i} className={i === 0 ? "font-medium text-foreground" : "text-right tabular-nums"}>
                  {cell}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
