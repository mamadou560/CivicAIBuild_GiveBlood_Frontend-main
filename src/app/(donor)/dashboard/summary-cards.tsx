"use client";

import { ChevronDown, Droplets, HandHeart } from "lucide-react";

import type { Donor } from "@/lib/api/donor";
import type { BloodTypeOrUnknown } from "@/lib/constants/blood-types";
import { messages } from "@/lib/i18n/messages";
import { cn } from "@/lib/utils";

import { AvailabilityCard } from "./availability-card";
import {
  cardAccentProps,
  cardDelayStyle,
  cardMotionClass,
} from "./card-motion";

export interface SummaryCardsProps {
  donor: Donor;
}

export function SummaryCards({ donor }: SummaryCardsProps) {
  const bloodType = (donor.blood_type ?? "unknown") as BloodTypeOrUnknown;
  const total = donor.total_donations ?? 0;
  const available = Boolean(donor.is_available);

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <BloodGroupCard bloodType={bloodType} />
      <AvailabilityCard
        variant="summary"
        isAvailable={available}
        nextEligibleDate={donor.next_eligible_date}
        className={cardMotionClass()}
        style={cardDelayStyle(40)}
        {...cardAccentProps("red")}
      />
      <TotalDonationsCard total={total} />
    </div>
  );
}

function BloodGroupCard({ bloodType }: { bloodType: BloodTypeOrUnknown }) {
  const display =
    bloodType === "unknown" ? messages.dashboard.bloodGroupUnknown : bloodType;
  const rh = rhFactor(bloodType);

  return (
    <article
      className={cardMotionClass(
        "flex flex-col gap-3 rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200",
      )}
      style={cardDelayStyle(0)}
      {...cardAccentProps("red")}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-sm font-medium text-slate-600">
          {messages.dashboard.bloodGroupLabel}
        </span>
        <span className="inline-flex size-10 items-center justify-center rounded-full bg-red-50 text-red-600">
          <Droplets aria-hidden className="size-5" />
        </span>
      </div>
      <p className="text-3xl font-bold tracking-tight text-slate-900">
        {display}
      </p>
      <span
        className={cn(
          "inline-flex w-fit items-center gap-0.5 rounded-md px-2 py-0.5 text-xs font-medium",
          rh === "positive" && "bg-red-50 text-red-700",
          rh === "negative" && "bg-slate-100 text-slate-700",
          rh === "unknown" && "bg-slate-100 text-slate-600",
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

function TotalDonationsCard({ total }: { total: number }) {
  return (
    <article
      className={cardMotionClass(
        "flex flex-col gap-3 rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200",
      )}
      style={cardDelayStyle(80)}
      {...cardAccentProps("red")}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-sm font-medium text-slate-600">
          {messages.dashboard.totalDonationsCardLabel}
        </span>
        <span className="inline-flex size-10 items-center justify-center rounded-full bg-red-50 text-red-600">
          <HandHeart aria-hidden className="size-5" />
        </span>
      </div>
      <p className="text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
        {total}
      </p>
      <p className="text-sm text-slate-600">{messages.dashboard.thankYou}</p>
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
