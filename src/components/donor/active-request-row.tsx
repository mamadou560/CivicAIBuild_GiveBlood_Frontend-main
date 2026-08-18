"use client";

import Link from "next/link";
import { MapPin } from "lucide-react";

import type { DonorRequestView } from "@/lib/api/donor";
import { messages } from "@/lib/i18n/messages";
import { cn } from "@/lib/utils";

type Urgency = "critical" | "urgent" | "routine";

const URGENCY_PILL: Record<Urgency, string> = {
  critical: "bg-red-50 text-red-600",
  urgent: "bg-red-50 text-red-600",
  routine: "bg-sky-50 text-sky-600",
};

export function ActiveRequestRow({ request }: { request: DonorRequestView }) {
  const urgency = (request.urgency ?? "routine") as Urgency;
  const bloodType = request.blood_type;
  const isAny = bloodType === "any" || !bloodType;
  const title = isAny
    ? messages.request.anyBloodNeeded
    : messages.dashboard.bloodNeededTitle(bloodType);
  const units = request.units_needed;

  return (
    <Link
      href={`/requests/${request.id}`}
      className="block rounded-xl transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500"
      aria-label={`${title}: ${request.hospital_name ?? ""}`}
    >
      <article className="flex items-center gap-3 rounded-xl bg-slate-50 px-3 py-3 transition-colors hover:bg-slate-100/80 sm:px-3.5 sm:py-3.5">
        <span
          className="inline-flex size-14 shrink-0 items-center justify-center rounded-full bg-[#FFEBEE] text-base font-bold leading-none text-[#F01E2C]"
          aria-hidden
        >
          {isAny ? "Any" : bloodType}
        </span>

        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <div className="flex items-start justify-between gap-2">
            <span className="text-sm font-semibold text-slate-900">
              {title}
            </span>
            <span
              className={cn(
                "inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
                URGENCY_PILL[urgency],
              )}
            >
              {messages.dashboard.activeRequestsUrgency[urgency]}
            </span>
          </div>
          <span className="truncate text-sm text-slate-500">
            {request.hospital_name}
          </span>
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
            {typeof request.distance_km === "number" ? (
              <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                <MapPin aria-hidden className="size-3" />
                {messages.dashboard.distanceKm(request.distance_km)}
              </span>
            ) : (
              <span />
            )}
            {typeof units === "number" && units > 0 && (
              <span className="text-xs font-medium text-red-600">
                {messages.dashboard.donorsNeeded(units)}
              </span>
            )}
          </div>
        </div>
      </article>
    </Link>
  );
}
