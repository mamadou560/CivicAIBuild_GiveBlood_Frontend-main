"use client";

import { Clock, ExternalLink, MapPin, Phone } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { Hospital } from "@/lib/api/donor";
import { messages } from "@/lib/i18n/messages";
import { useCentres } from "@/lib/queries/centres";
import { cn } from "@/lib/utils";

export function CentresSubtitle({ className }: { className?: string }) {
  const { data } = useCentres();
  return <p className={className}>{messages.centres.subtitle(data?.length)}</p>;
}

export function CentresList() {
  const { data, isPending, isError } = useCentres();

  if (isPending) {
    return (
      <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <li key={i}>
            <Skeleton className="h-48 w-full rounded-xl" />
          </li>
        ))}
      </ul>
    );
  }

  if (isError) {
    return (
      <p className="w-full rounded-xl border border-border bg-card px-4 py-10 text-center text-sm text-muted-foreground shadow-sm">
        {messages.centres.loadError}
      </p>
    );
  }

  if (!data || data.length === 0) {
    return (
      <p className="w-full rounded-xl border border-border bg-card px-4 py-12 text-center text-sm text-muted-foreground shadow-sm">
        {messages.centres.empty}
      </p>
    );
  }

  return (
    <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {data.map((hospital) => (
        <li key={hospital.id}>
          <CentreCard hospital={hospital} />
        </li>
      ))}
    </ul>
  );
}

function CentreCard({ hospital }: { hospital: Hospital }) {
  const { name, city, region, phone, operating_hours, latitude, longitude } = hospital;
  const directionsHref =
    typeof latitude === "number" && typeof longitude === "number"
      ? `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`
      : null;

  return (
    <article className="flex h-full flex-col gap-4 rounded-xl border border-border bg-card p-4 shadow-sm">
      <div className="flex min-w-0 flex-col gap-2">
        <h2 className="text-base font-semibold text-foreground">{name}</h2>
        {(city || region) && (
          <p className="flex items-start gap-1.5 text-sm text-muted-foreground">
            <MapPin aria-hidden className="mt-0.5 size-3.5 shrink-0" />
            <span>
              {city}
              {city && region ? " · " : ""}
              {region}
            </span>
          </p>
        )}
        {operating_hours && (
          <p className="flex items-start gap-1.5 text-sm text-muted-foreground">
            <Clock aria-hidden className="mt-0.5 size-3.5 shrink-0" />
            <span>
              <span className="sr-only">{messages.centres.hoursLabel}: </span>
              {operating_hours}
            </span>
          </p>
        )}
        {phone && (
          <p className="flex items-start gap-1.5 text-sm text-foreground">
            <Phone aria-hidden className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
            <span>{phone}</span>
          </p>
        )}
      </div>

      <div className="mt-auto flex flex-col gap-2 sm:flex-row">
        {phone && (
          <a
            href={`tel:${phone}`}
            aria-label={`${messages.centres.callCta} ${name}`}
            className={cn(
              buttonVariants({ variant: "outline" }),
              "h-11 w-full shrink-0 border-border bg-card text-primary hover:bg-primary-subtle sm:w-auto sm:flex-1",
            )}
          >
            <Phone aria-hidden className="size-4" />
            {messages.centres.callCta}
          </a>
        )}
        {directionsHref && (
          <a
            href={directionsHref}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${messages.centres.directionsCta} ${name}`}
            className={cn(
              buttonVariants({ variant: "default" }),
              "h-11 w-full shrink-0 sm:w-auto sm:flex-1",
            )}
          >
            {messages.centres.directionsCta}
            <ExternalLink aria-hidden className="size-4" />
          </a>
        )}
      </div>
    </article>
  );
}
