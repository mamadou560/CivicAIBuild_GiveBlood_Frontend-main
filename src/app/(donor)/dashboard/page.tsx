"use client";

import { MapPin } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";
import { RequireAuth } from "@/lib/auth/require-auth";
import { useAuth } from "@/lib/auth/auth-context";
import { messages } from "@/lib/i18n/messages";

import { InstallBanner } from "@/components/pwa/install-banner";

import { ActiveRequests } from "./active-requests";
import { BloodGroupStatsCard } from "./blood-group-stats-card";
import { cardDelayStyle } from "./card-motion";
import { DonationOverviewCard } from "./donation-overview-card";
import { DonationsTrendCard } from "./donations-trend-card";
import { RecentNotificationsCard } from "./recent-notifications-card";
import { SummaryCards } from "./summary-cards";

export default function DashboardPage() {
  return (
    <RequireAuth fallback={<DashboardSkeleton />}>
      <DashboardContent />
    </RequireAuth>
  );
}

function DashboardContent() {
  const { donor, status } = useAuth();

  if (status === "initializing" || (status === "authenticated" && !donor)) {
    return <DashboardSkeleton />;
  }

  if (!donor) {
    return (
      <Section>
        <p className="text-sm text-slate-600">{messages.dashboard.loadError}</p>
      </Section>
    );
  }

  const firstName = donor.name?.split(" ")[0] ?? donor.name ?? "";
  const period = greetingPeriod();

  return (
    <Section>
      <header
        className="dashboard-card-motion flex items-start justify-between gap-3"
        style={cardDelayStyle(0)}
      >
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold text-slate-900 md:text-3xl">
            {messages.dashboard.greeting(period, firstName)}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {messages.dashboard.subtitle}
          </p>
        </div>
        {donor.city ? (
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-sm font-medium text-slate-700 shadow-sm ring-1 ring-slate-200">
            <MapPin aria-hidden className="size-3.5 text-slate-500" />
            {donor.city}
          </span>
        ) : null}
      </header>

      <SummaryCards donor={donor} />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:items-stretch">
        <DonationOverviewCard donor={donor} />
        <ActiveRequests />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:items-stretch">
        <BloodGroupStatsCard />
        <DonationsTrendCard />
        <RecentNotificationsCard donor={donor} />
      </div>

      <InstallBanner />
    </Section>
  );
}

function greetingPeriod(): "morning" | "afternoon" | "evening" {
  const hour = new Date().getHours();
  if (hour < 12) return "morning";
  if (hour < 17) return "afternoon";
  return "evening";
}

function Section({ children }: { children: React.ReactNode }) {
  return (
    <div className="dashboard-surface min-h-full">
      <section className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-6 md:px-6">
        {children}
      </section>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <Section>
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-4 w-72" />
        </div>
        <Skeleton className="h-8 w-24 rounded-full" />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Skeleton className="h-32 w-full rounded-xl" />
        <Skeleton className="h-32 w-full rounded-xl" />
        <Skeleton className="h-32 w-full rounded-xl" />
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Skeleton className="h-80 w-full rounded-xl" />
        <Skeleton className="h-80 w-full rounded-xl" />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Skeleton className="h-56 w-full rounded-xl" />
        <Skeleton className="h-56 w-full rounded-xl" />
        <Skeleton className="h-56 w-full rounded-xl" />
      </div>
    </Section>
  );
}
