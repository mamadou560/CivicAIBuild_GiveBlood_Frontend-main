"use client";

import Link from "next/link";
import { HelpCircle, MapPin, Phone } from "lucide-react";

import { BloodTypeBadge, VerificationBadge } from "@/components/badges";
import { Card, CardContent } from "@/components/ui/card";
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

  if (status === "initializing" || (status === "authenticated" && !donor)) {
    return <ProfileSkeleton />;
  }

  if (!donor) {
    return (
      <Section>
        <p className="text-sm text-slate-600">{messages.dashboard.loadError}</p>
      </Section>
    );
  }

  return (
    <Section>
      <ProfileHeader donor={donor} />
      <AvailabilityCard isAvailable={Boolean(donor.is_available)} />
      <EligibilityCard
        nextEligibleDate={donor.next_eligible_date}
        totalDonations={donor.total_donations ?? 0}
      />
      <DonationHistory />
      <Link
        href="/faq"
        className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-900 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500"
      >
        <span className="flex items-center gap-2">
          <HelpCircle aria-hidden className="size-4 text-slate-500" />
          {messages.profile.faqCta}
        </span>
        <span aria-hidden className="text-slate-400">
          ›
        </span>
      </Link>
      <div className="flex flex-col gap-2">
        <EditProfileDialog donor={donor} />
        <ProfileSignOutButton />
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
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold text-slate-900 md:text-3xl">
          {donor.name ?? messages.profile.title}
        </h1>
        <div className="flex flex-wrap items-center gap-2">
          <BloodTypeBadge
            type={(donor.blood_type ?? "unknown") as BloodTypeOrUnknown}
            size="md"
          />
          <VerificationBadge verified={verified} />
        </div>
        {!verified && (
          <Link
            href="/centres"
            className="mt-1 text-sm font-medium text-red-600 underline-offset-2 hover:underline"
          >
            {messages.profile.unverifiedCta}
          </Link>
        )}
      </div>

      <Card size="sm">
        <CardContent className="flex flex-col gap-3">
          <Row
            icon={<Phone aria-hidden className="size-4 text-slate-500" />}
            label={messages.profile.contactTitle}
            value={phone}
          />
          <Row
            icon={<MapPin aria-hidden className="size-4 text-slate-500" />}
            label={messages.profile.locationTitle}
            value={city}
          />
        </CardContent>
      </Card>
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
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-slate-100">
        {icon}
      </span>
      <div className="flex flex-col">
        <span className="text-xs uppercase tracking-wide text-slate-500">
          {label}
        </span>
        <span className="text-sm font-medium text-slate-900">{value}</span>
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
    <Card size="sm">
      <CardContent className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
            {messages.profile.eligibilityTitle}
          </span>
          <span className="text-sm text-slate-900">{eligibleLabel}</span>
        </div>
        <div className="flex flex-col items-end">
          <span className="text-3xl font-bold text-red-600 tabular-nums">
            {totalDonations}
          </span>
          <span className="text-xs text-slate-500">
            {messages.dashboard.lifetimeTitle.toLowerCase()}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

function Section({ children }: { children: React.ReactNode }) {
  return (
    <section className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 py-6">
      {children}
    </section>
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
