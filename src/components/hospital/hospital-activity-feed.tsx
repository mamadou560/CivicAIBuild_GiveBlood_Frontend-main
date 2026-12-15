"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  Ban,
  BellRing,
  CheckCircle2,
  Clock,
  Droplet,
  FilePlus2,
  MapPinCheck,
  Package,
  ThumbsDown,
  ThumbsUp,
  type LucideIcon,
} from "lucide-react";

import { EmptyState, ErrorState } from "@/components/shared/query-states";
import { RangeSwitch, rangeOptions } from "@/components/shared/range-switch";
import { DashboardHeader } from "@/components/ui/dashboard-header";
import { Skeleton } from "@/components/ui/skeleton";
import { useStaffAuth } from "@/lib/auth/staff-auth-context";
import { messages } from "@/lib/i18n/messages";
import { dayKey, formatDate, formatTime } from "@/lib/reports/date-range";
import {
  fetchHospitalActivity,
  type ActivityEvent,
  type ActivityKind,
} from "@/lib/supabase/staff-insights";

const t = messages.pages.activity;
const RANGES = rangeOptions([7, 30]);

const ICONS: Record<ActivityKind, { icon: LucideIcon; tone: string }> = {
  request_posted: { icon: FilePlus2, tone: "bg-red-50 text-red-700" },
  request_fulfilled: { icon: CheckCircle2, tone: "bg-green-50 text-green-700" },
  request_cancelled: { icon: Ban, tone: "bg-slate-100 text-slate-700" },
  request_expired: { icon: Clock, tone: "bg-slate-100 text-slate-700" },
  wave_sent: { icon: BellRing, tone: "bg-amber-50 text-amber-700" },
  donor_accepted: { icon: ThumbsUp, tone: "bg-green-50 text-green-700" },
  donor_declined: { icon: ThumbsDown, tone: "bg-slate-100 text-slate-700" },
  donor_arrived: { icon: MapPinCheck, tone: "bg-sky-50 text-sky-700" },
  donation_confirmed: { icon: Droplet, tone: "bg-red-50 text-red-700" },
  stock_updated: { icon: Package, tone: "bg-slate-100 text-slate-700" },
};

function describe(e: ActivityEvent): string {
  const type = e.bloodType ?? "";
  switch (e.kind) {
    case "request_posted":
      return t.events.request_posted(type, e.units ?? 0, e.actorName);
    case "request_fulfilled":
      return t.events.request_fulfilled(type);
    case "request_cancelled":
      return t.events.request_cancelled(type);
    case "request_expired":
      return t.events.request_expired(type);
    case "wave_sent":
      return t.events.wave_sent(e.waveNumber ?? 1, e.units ?? 0);
    case "donor_accepted":
      return t.events.donor_accepted(e.donorName);
    case "donor_declined":
      return t.events.donor_declined(e.donorName);
    case "donor_arrived":
      return t.events.donor_arrived(e.donorName);
    case "donation_confirmed":
      return t.events.donation_confirmed(e.donorName);
    case "stock_updated":
      return t.events.stock_updated(type, e.units ?? 0);
  }
}

function dayLabel(key: string, at: string): string {
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (key === dayKey(today)) return t.today;
  if (key === dayKey(yesterday)) return t.yesterday;
  return formatDate(at);
}

export function HospitalActivityFeed() {
  const { staff } = useStaffAuth();
  const hospitalId = staff?.hospital_id;
  const [days, setDays] = useState(7);

  const query = useQuery({
    queryKey: ["hospital", "activity", hospitalId, days],
    enabled: hospitalId != null,
    queryFn: () => fetchHospitalActivity(hospitalId!, days),
    staleTime: 30_000,
  });

  const groups = useMemo(() => {
    const out: { key: string; label: string; events: ActivityEvent[] }[] = [];
    for (const e of query.data ?? []) {
      const key = dayKey(e.at);
      const last = out[out.length - 1];
      if (last && last.key === key) last.events.push(e);
      else out.push({ key, label: dayLabel(key, e.at), events: [e] });
    }
    return out;
  }, [query.data]);

  return (
    <div className="hospital-fade-in flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <DashboardHeader title={t.title} description={t.subtitle} />
        <RangeSwitch options={RANGES} value={days} onChange={(v) => v != null && setDays(v)} />
      </div>

      {query.isPending ? (
        <div className="surface flex flex-col gap-3 rounded-2xl p-5">
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      ) : query.isError ? (
        <ErrorState onRetry={() => void query.refetch()} />
      ) : groups.length === 0 ? (
        <EmptyState preview="list" title={messages.pages.empty.activityTitle} message={t.empty} />
      ) : (
        <div className="flex flex-col gap-6">
          {groups.map((g) => (
            <section key={g.key} aria-labelledby={`activity-${g.key}`} className="flex flex-col gap-2">
              <h2
                id={`activity-${g.key}`}
                className="px-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase"
              >
                {g.label}
              </h2>
              <ol className="surface divide-y divide-border rounded-2xl">
                {g.events.map((e) => {
                  const { icon: Icon, tone } = ICONS[e.kind];
                  return (
                    <li key={e.id} className="flex items-start gap-3 px-4 py-3">
                      <span className={`mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full ${tone}`}>
                        <Icon aria-hidden className="size-4" />
                      </span>
                      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <p className="text-sm font-medium text-foreground">{describe(e)}</p>
                        <p className="text-xs text-muted-foreground tabular-nums">
                          <time dateTime={e.at}>{formatTime(e.at)}</time>
                        </p>
                      </div>
                      {e.requestId != null ? (
                        <Link
                          href={`/hospital/requests/${e.requestId}`}
                          className="inline-flex min-h-11 shrink-0 items-center rounded-lg px-2 text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                        >
                          {t.viewRequest}
                        </Link>
                      ) : null}
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
