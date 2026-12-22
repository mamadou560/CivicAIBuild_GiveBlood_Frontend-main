"use client";

import Link from "next/link";
import { ChevronDown, Droplets, HandHeart } from "lucide-react";

import type { Donor } from "@/lib/api/donor";
import type { BloodTypeOrUnknown } from "@/lib/constants/blood-types";
import { messages } from "@/lib/i18n/messages";
import { cn } from "@/lib/utils";

import { AvailabilityCard } from "./availability-card";
import { cardDelayStyle, cardMotionClass } from "./card-motion";

export interface SummaryCardsProps {
  donor: Donor;
}

export function SummaryCards({ donor }: SummaryCardsProps) {
  const bloodType = (donor.blood_type ?? "unknown") as BloodTypeOrUnknown;
  const total = donor.total_donations ?? 0;
  const available = Boolean(donor.is_available);

  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
      <div className="order-2 min-w-0 md:order-none">
        <BloodGroupCard bloodType={bloodType} />
      </div>
      <div className="order-1 min-w-0 md:order-none">
        <AvailabilityCard
          variant="summary"
          isAvailable={available}
          nextEligibleDate={donor.next_eligible_date}
          className={cardMotionClass("h-full")}
          style={cardDelayStyle(40)}
        />
      </div>
      <div className="order-3 min-w-0 md:order-none">
        <TotalDonationsCard total={total} />
      </div>
    </div>
  );
}

function BloodGroupCard({ bloodType }: { bloodType: BloodTypeOrUnknown }) {
  if (bloodType === "unknown") return <UnknownBloodGroupCard />;
  const display = bloodType;
  const rh = rhFactor(bloodType);

  return (
    <article
      className={cardMotionClass("flex h-full flex-col gap-3 p-4")}
      style={cardDelayStyle(0)}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-sm font-medium text-muted-foreground">
          {messages.dashboard.bloodGroupLabel}
        </span>
        <span className="inline-flex size-10 items-center justify-center rounded-full bg-primary-subtle text-primary">
          <Droplets aria-hidden className="size-5" />
        </span>
      </div>
      <p className="text-3xl font-bold tracking-tight text-foreground">
        {display}
      </p>
      <span
        className={cn(
          "inline-flex w-fit items-center gap-0.5 rounded-md px-2 py-0.5 text-xs font-medium text-foreground",
          rh === "positive" && "bg-primary-subtle",
          rh !== "positive" && "bg-slate-100",
        )}
      >
        {rh === "positive" && <ChevronDown aria-hidden className="size-3" />}
        {rh === "positive"
          ? messages.dashboard.bloodGroupPositive
          : rh === "negative"
            ? messages.dashboard.bloodGroupNegative
            : messages.dashboard.bloodGroupUnknown}
      </span>
    </article>
  );
}

/** Registered with "I don't know my blood type": explain and offer to add it. */
function UnknownBloodGroupCard() {
  return (
    <article
      className={cardMotionClass("flex h-full flex-col gap-3 p-4")}
      style={cardDelayStyle(0)}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-sm font-medium text-muted-foreground">
          {messages.dashboard.bloodGroupLabel}
        </span>
        <span className="inline-flex size-10 items-center justify-center rounded-full bg-primary-subtle text-primary">
          <Droplets aria-hidden className="size-5" />
        </span>
      </div>
      <p className="text-3xl font-bold tracking-tight text-foreground">
        {messages.dashboard.bloodGroupUnknown}
      </p>
      <p className="text-sm text-muted-foreground">
        {messages.dashboard.bloodGroupUnknownBody}
      </p>
      <Link
        href="/profile?edit=blood"
        className="mt-auto inline-flex h-11 w-fit items-center rounded-lg border border-border bg-card px-4 text-sm font-medium text-primary hover:bg-primary-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        {messages.dashboard.bloodGroupAddCta}
      </Link>
    </article>
  );
}

function TotalDonationsCard({ total }: { total: number }) {
  return (
    <article
      className={cardMotionClass("flex h-full flex-col gap-3 p-4")}
      style={cardDelayStyle(80)}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-sm font-medium text-muted-foreground">
          {messages.dashboard.totalDonationsCardLabel}
        </span>
        <span className="inline-flex size-10 items-center justify-center rounded-full bg-primary-subtle text-primary">
          <HandHeart aria-hidden className="size-5" />
        </span>
      </div>
      <p className="text-3xl font-bold tracking-tight text-foreground tabular-nums">
        {total}
      </p>
      <p className="text-sm text-muted-foreground">{messages.dashboard.thankYou}</p>
    </article>
  );
}

function rhFactor(
  bloodType: BloodTypeOrUnknown,
): "positive" | "negative" | "unknown" {
  if (!bloodType || bloodType === "unknown") return "unknown";
  if (bloodType.endsWith("+")) return "positive";
  if (bloodType.endsWith("-")) return "negative";
  return "unknown";
}
