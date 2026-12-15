"use client";

import Link from "next/link";
import { MapPin } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import type { DonorRequestView } from "@/lib/api/donor";
import { messages } from "@/lib/i18n/messages";
import { cn } from "@/lib/utils";

type Urgency = "critical" | "urgent" | "routine";

const URGENCY_PILL: Record<Urgency, string> = {
  critical: "bg-emergency text-white",
  urgent: "bg-warning-light text-warning",
  routine: "bg-slate-100 text-foreground",
};

export function ActiveRequestRow({
  request,
  variant = "embedded",
}: {
  request: DonorRequestView;
  variant?: "embedded" | "card";
}) {
  const urgency = (request.urgency ?? "routine") as Urgency;
  const bloodType = request.blood_type;
  const isAny = bloodType === "any" || !bloodType;
  const title = isAny
    ? messages.request.anyBloodNeeded
    : messages.dashboard.bloodNeededTitle(bloodType);
  const units = request.units_needed;
  const posted = request.created_at ? formatPostedAt(request.created_at) : "";
  const responded =
    request.my_response === "accepted" || request.my_response === "declined";

  return (
    <Link
      href={`/requests/${request.id}`}
      className="block h-full rounded-xl transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      aria-label={`${title}: ${request.hospital_name ?? ""}`}
    >
      {variant === "card" ? (
        <article
          className={cn(
            "card-accent flex h-full flex-col gap-4 rounded-xl border bg-card p-4 shadow-sm transition-colors hover:border-primary/40",
            urgency === "critical" ? "border-emergency/40" : "border-border",
          )}
        >
          <div className="flex items-start justify-between gap-3">
            <span
              className="inline-flex size-16 shrink-0 items-center justify-center rounded-full bg-primary-subtle text-lg font-bold leading-none text-primary"
              aria-hidden
            >
              {isAny ? "Any" : bloodType}
            </span>
            <span
              className={cn(
                "inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-semibold tracking-wide",
                URGENCY_PILL[urgency],
              )}
            >
              {messages.request.urgencyLabel[urgency]}
            </span>
          </div>

          <div className="flex min-w-0 flex-col gap-1">
            <span className="text-base font-semibold text-foreground">{title}</span>
            {request.hospital_name ? (
              <span className="truncate text-sm text-foreground">
                {request.hospital_name}
              </span>
            ) : null}
            <LocationLine
              city={request.hospital_city}
              distanceKm={request.distance_km}
            />
          </div>

          <div className="flex flex-col gap-1 text-sm text-muted-foreground">
            {typeof units === "number" && units > 0 ? (
              <div>{messages.request.unitsNeeded(units)}</div>
            ) : null}
            {posted ? <div>{posted}</div> : null}
            {responded ? <div>{messages.request.alreadyResponded}</div> : null}
          </div>

          <span
            className={cn(
              buttonVariants({
                variant: urgency === "critical" ? "default" : "outline",
              }),
              "mt-auto h-11 w-full",
              urgency !== "critical" &&
                "border-border bg-card text-primary hover:bg-primary-subtle",
            )}
          >
            {messages.dashboard.viewRequest}
          </span>
        </article>
      ) : (
      <article
        className={cn(
          "flex items-center gap-3 rounded-xl border bg-background px-3 py-3 transition-colors hover:bg-card sm:px-3.5 sm:py-3.5",
          urgency === "critical" ? "border-emergency/40" : "border-border",
        )}
      >
        <span
          className="inline-flex size-14 shrink-0 items-center justify-center rounded-full bg-primary-subtle text-base font-bold leading-none text-primary"
          aria-hidden
        >
          {isAny ? "Any" : bloodType}
        </span>

        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <div className="flex items-start justify-between gap-2">
            <span className="text-sm font-semibold text-foreground">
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
              <span className="text-xs font-medium text-foreground">
                {messages.dashboard.donorsNeeded(units)}
              </span>
            )}
          </div>
        </div>
      </article>
      )}
    </Link>
  );
}

function LocationLine({
  city,
  distanceKm,
}: {
  city: string | undefined;
  distanceKm: number | undefined;
}) {
  const distance =
    typeof distanceKm === "number" ? messages.dashboard.distanceKm(distanceKm) : null;
  if (!city && !distance) return null;

  return (
    <span className="inline-flex min-w-0 items-center gap-1 text-sm text-muted-foreground">
      <MapPin aria-hidden className="size-3.5 shrink-0" />
      <span className="truncate">
        {[city, distance].filter(Boolean).join(" · ")}
      </span>
    </span>
  );
}

function formatPostedAt(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const diffMs = Date.now() - then;
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return messages.request.postedJustNow;
  if (mins < 60) return messages.request.postedMinutesAgo(mins);
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return messages.request.postedHoursAgo(hrs);
  const days = Math.floor(hrs / 24);
  return messages.request.postedDaysAgo(days);
}
