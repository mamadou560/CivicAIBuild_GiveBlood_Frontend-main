"use client";

import Link from "next/link";
import { Droplets, MapPin } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";
import { RequireAuth } from "@/lib/auth/require-auth";
import { useAuth } from "@/lib/auth/auth-context";
import { messages } from "@/lib/i18n/messages";

import { InstallBanner } from "@/components/pwa/install-banner";

import { ActiveRequests } from "./active-requests";
import { BloodGroupStatsCard } from "./blood-group-stats-card";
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
        <p className="text-sm text-muted-foreground">{messages.dashboard.loadError}</p>
      </Section>
    );
  }

  const firstName = donor.name?.split(" ")[0] ?? donor.name ?? "";
  const period = greetingPeriod();

  return (
    <Section>
      <header className="flex flex-col gap-4">
        <Link
          href="/dashboard"
          className="flex w-fit items-center gap-2 text-brand transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          aria-label={messages.app.name}
        >
          <Droplets aria-hidden className="size-6" />
          <span className="text-sm font-semibold">{messages.app.name}</span>
        </Link>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold text-foreground">
              {messages.dashboard.greeting(period, firstName)}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {messages.dashboard.subtitle}
            </p>
          </div>
          <div className="flex flex-col items-stretch gap-2 sm:items-end">
            {donor.city ? (
              <span className="inline-flex max-w-full items-center gap-1.5 self-start rounded-full border border-border bg-card px-3 py-1.5 text-sm font-medium text-foreground sm:self-end">
                <MapPin aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
                <span className="truncate">{donor.city}</span>
              </span>
            ) : null}
            <Link
              href="/centres"
              className="inline-flex h-11 items-center justify-center rounded-lg border border-border bg-card px-4 text-sm font-medium text-primary transition-colors hover:bg-primary-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {messages.dashboard.viewCentres}
            </Link>
          </div>
        </div>
      </header>

      <SummaryCards donor={donor} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-stretch">
        <div className="order-2 min-w-0 lg:order-1">
          <DonationOverviewCard donor={donor} />
        </div>
        <div className="order-1 min-w-0 lg:order-2">
          <ActiveRequests />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 xl:items-stretch">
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
      <section className="flex w-full flex-1 flex-col gap-5 px-4 pt-8 pb-6 sm:px-6 md:px-8 2xl:px-10">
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
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Skeleton className="h-56 w-full rounded-xl" />
        <Skeleton className="h-56 w-full rounded-xl" />
        <Skeleton className="h-56 w-full rounded-xl" />
      </div>
    </Section>
  );
}
