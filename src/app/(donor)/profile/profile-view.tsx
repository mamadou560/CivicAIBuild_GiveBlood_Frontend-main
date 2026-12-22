"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Droplets, HelpCircle, History, MapPin, Phone, Settings } from "lucide-react";

import { BloodTypeBadge, VerificationBadge } from "@/components/badges";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/lib/auth/auth-context";
import { messages } from "@/lib/i18n/messages";
import type { BloodTypeOrUnknown } from "@/lib/constants/blood-types";
import type { Donor } from "@/lib/api/donor";

import { AvailabilityCard } from "@/app/(donor)/dashboard/availability-card";
import { DonationHistory } from "./donation-history";
import { EditProfileDialog } from "./edit-profile-dialog";
import { ProfileSignOutButton } from "./sign-out-button";

export function ProfileView() {
  const { donor, status } = useAuth();
  // Dashboard "Add your blood group" links here with ?edit=blood.
  const openEditor = useSearchParams().get("edit") === "blood";

  if (status === "initializing" || (status === "authenticated" && !donor)) {
    return <ProfileSkeleton />;
  }

  if (!donor) {
    return (
      <Section>
        <p className="text-sm text-muted-foreground">{messages.dashboard.loadError}</p>
      </Section>
    );
  }

  return (
    <Section>
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-5 lg:col-start-1">
      <ProfileHeader donor={donor} />
      <AvailabilityCard isAvailable={Boolean(donor.is_available)} />
      <EligibilityCard
        nextEligibleDate={donor.next_eligible_date}
        totalDonations={donor.total_donations ?? 0}
      />
      </div>
      <DonationHistory className="lg:col-start-2 lg:row-start-1 lg:row-span-6" />
      <nav className="flex flex-col gap-2 lg:col-start-1">
        {[
          { href: "/settings", label: messages.pages.settings.title, Icon: Settings },
          { href: "/history", label: messages.pages.history.title, Icon: History },
          { href: "/faq", label: messages.profile.faqCta, Icon: HelpCircle },
        ].map(({ href, label, Icon }) => (
          <Link
            key={href}
            href={href}
            className="flex h-11 items-center justify-between rounded-xl border border-border bg-card px-4 text-sm font-medium text-foreground shadow-sm hover:bg-primary-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <span className="flex items-center gap-2">
              <Icon aria-hidden className="size-4 text-slate-500" />
              {label}
            </span>
            <span aria-hidden className="text-slate-400">
              ›
            </span>
          </Link>
        ))}
      </nav>
      <div className="flex flex-col gap-2 lg:col-start-1">
        <EditProfileDialog donor={donor} defaultOpen={openEditor} />
        <ProfileSignOutButton />
      </div>
      </div>
    </Section>
  );
}

function ProfileHeader({ donor }: { donor: Donor }) {
  const city = donor.city ?? "—";
  const phone = donor.phone ?? "—";
  const verified = Boolean(donor.is_verified);

  return (
    <header className="flex flex-col gap-4">
      <Link
        href="/dashboard"
        className="flex w-fit items-center gap-2 text-brand transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        aria-label={messages.app.name}
      >
        <Droplets aria-hidden className="size-6" />
        <span className="text-sm font-semibold">{messages.app.name}</span>
      </Link>
      <div className="flex flex-col gap-1">
        <h1 className="page-title text-foreground">
          {donor.name ?? messages.profile.title}
        </h1>
        <div className="flex flex-wrap items-center gap-2">
          <BloodTypeBadge
            type={(donor.blood_type ?? "unknown") as BloodTypeOrUnknown}
            size="md"
            className="bg-primary-subtle text-foreground"
          />
          <VerificationBadge verified={verified} />
        </div>
        {(donor.blood_type ?? "unknown") === "unknown" && (
          <p className="text-sm text-muted-foreground">
            {messages.profile.bloodTypeUnknownHint}
          </p>
        )}
        {!verified && (
          <Link
            href="/centres"
            className="mt-1 text-sm font-medium text-primary underline-offset-2 hover:text-primary-hover hover:underline"
          >
            {messages.profile.unverifiedCta}
          </Link>
        )}
      </div>

      <article className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 shadow-sm">
        <Row
          icon={<Phone aria-hidden className="size-4 text-muted-foreground" />}
          label={messages.profile.contactTitle}
          value={phone}
        />
        <Row
          icon={<MapPin aria-hidden className="size-4 text-muted-foreground" />}
          label={messages.profile.locationTitle}
          value={city}
        />
      </article>
    </header>
  );
}

interface RowProps {
  icon: React.ReactNode;
  label: string;
  value: string;
}

function Row({ icon, label, value }: RowProps) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-muted-foreground">
        {icon}
      </span>
      <div className="flex min-w-0 flex-col">
        <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {label}
        </span>
        <span className="truncate text-sm font-medium text-foreground">{value}</span>
      </div>
    </div>
  );
}

function EligibilityCard({
  nextEligibleDate,
  totalDonations,
}: {
  nextEligibleDate: string | null | undefined;
  totalDonations: number;
}) {
  const wait = parseWaitDate(nextEligibleDate);
  const eligibleLabel = wait
    ? messages.dashboard.eligibleWait(formatDate(wait))
    : messages.profile.nextEligibleNone;

  return (
    <article className="flex items-start justify-between gap-4 rounded-xl border border-border bg-card p-4 shadow-sm">
      <div className="flex min-w-0 flex-col gap-1">
        <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {messages.profile.eligibilityTitle}
        </span>
        <span
          className={
            wait ? "text-sm font-medium text-warning" : "text-sm font-medium text-success"
          }
        >
          {eligibleLabel}
        </span>
      </div>
      <div className="flex shrink-0 flex-col items-end">
        <span className="text-3xl font-bold text-foreground tabular-nums">
          {totalDonations}
        </span>
        <span className="text-xs text-muted-foreground">
          {messages.dashboard.lifetimeTitle.toLowerCase()}
        </span>
      </div>
    </article>
  );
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

function ProfileSkeleton() {
  return (
    <Section>
      <Skeleton className="h-8 w-48" />
      <div className="flex gap-2">
        <Skeleton className="h-7 w-14" />
        <Skeleton className="h-7 w-24" />
      </div>
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-20 w-full" />
      <Skeleton className="h-20 w-full" />
      <Skeleton className="h-40 w-full" />
    </Section>
  );
}

function parseWaitDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return parsed.getTime() > today.getTime() ? parsed : null;
}

function formatDate(date: Date): string {
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
