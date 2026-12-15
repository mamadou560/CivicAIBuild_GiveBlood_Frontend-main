"use client";

import type { LucideIcon } from "lucide-react";
import {
  ClipboardList,
  Clock,
  Heart,
  ShieldCheck,
  Users,
} from "lucide-react";

import type { AdminStatsOverview } from "@/lib/api/admin";
import { messages } from "@/lib/i18n/messages";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const STATS = [
  {
    key: "total_donors",
    label: () => messages.admin.dashboard.statTotalDonors,
    caption: () => messages.admin.dashboard.statTotalDonorsCaption,
    format: (n: number) => n.toLocaleString(),
    Icon: Users,
    iconClassName: "bg-red-50 text-red-600",
  },
  {
    key: "verified_donors",
    label: () => messages.admin.dashboard.statVerifiedDonors,
    caption: () => messages.admin.dashboard.statVerifiedDonorsCaption,
    format: (n: number) => n.toLocaleString(),
    Icon: ShieldCheck,
    iconClassName: "bg-blue-50 text-blue-600",
  },
  {
    key: "active_requests",
    label: () => messages.admin.dashboard.statActiveRequests,
    caption: () => messages.admin.dashboard.statActiveRequestsCaption,
    format: (n: number) => n.toLocaleString(),
    Icon: ClipboardList,
    iconClassName: "bg-amber-50 text-amber-600",
  },
  {
    key: "donations_this_month",
    label: () => messages.admin.dashboard.statDonationsMonth,
    caption: () => messages.admin.dashboard.statDonationsMonthCaption,
    format: (n: number) => n.toLocaleString(),
    Icon: Heart,
    iconClassName: "bg-purple-50 text-purple-600",
  },
  {
    key: "avg_response_time_minutes",
    label: () => messages.admin.dashboard.statAvgResponse,
    caption: () => messages.admin.dashboard.statAvgResponseCaption,
    format: (n: number) => messages.admin.dashboard.minutes(n),
    Icon: Clock,
    iconClassName: "bg-green-50 text-green-600",
  },
] as const satisfies ReadonlyArray<{
  key: keyof AdminStatsOverview;
  label: () => string;
  caption: () => string;
  format: (n: number) => string;
  Icon: LucideIcon;
  iconClassName: string;
}>;

type StatKey = (typeof STATS)[number]["key"];

export function AdminStatCards({
  overview,
  isPending,
}: {
  overview: AdminStatsOverview | undefined;
  isPending: boolean;
}) {
  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
      {STATS.map((stat) => {
        const raw = overview?.[stat.key as StatKey];
        const value =
          typeof raw === "number" ? stat.format(raw) : messages.admin.dashboard.statUnavailable;
        const Icon = stat.Icon;
        return (
          <li
            key={stat.key}
            className="card-accent rounded-xl bg-card p-4 shadow-sm ring-1 ring-slate-200"
          >
            <div className="flex items-start gap-3">
              <span
                className={cn(
                  "inline-flex size-12 shrink-0 items-center justify-center rounded-xl",
                  stat.iconClassName,
                )}
                aria-hidden
              >
                <Icon className="size-6" strokeWidth={2} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  {stat.label()}
                </p>
                {isPending ? (
                  <Skeleton className="mt-2 h-8 w-20" />
                ) : (
                  <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">
                    {value}
                  </p>
                )}
                <p className="mt-1 text-xs text-slate-500">{stat.caption()}</p>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
