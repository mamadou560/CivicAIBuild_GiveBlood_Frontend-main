"use client";

import { Clock, ExternalLink, MapPin, Phone } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { Hospital } from "@/lib/api/donor";
import { messages } from "@/lib/i18n/messages";
import { useCentres } from "@/lib/queries/centres";

export function CentresList() {
  const { data, isPending, isError } = useCentres();

  if (isPending) {
    return (
      <ul className="flex flex-col gap-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <li key={i}>
            <Skeleton className="h-40 w-full rounded-xl" />
          </li>
        ))}
      </ul>
    );
  }

  if (isError) {
    return <p className="text-sm text-slate-600">{messages.centres.loadError}</p>;
  }

  if (!data || data.length === 0) {
    return (
      <p className="rounded-lg bg-slate-50 px-4 py-6 text-center text-sm text-slate-600">
        {messages.centres.empty}
      </p>
    );
  }

  return (
    <ul className="flex flex-col gap-3">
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
    <Card>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="text-base font-semibold text-slate-900">{name}</h2>
          {(city || region) && (
            <p className="flex items-center gap-1.5 text-sm text-slate-600">
              <MapPin aria-hidden className="size-3.5" />
              <span>
                {city}
                {city && region ? " · " : ""}
                {region}
              </span>
            </p>
          )}
          {operating_hours && (
            <p className="flex items-center gap-1.5 text-sm text-slate-600">
              <Clock aria-hidden className="size-3.5" />
              <span>
                <span className="sr-only">{messages.centres.hoursLabel}: </span>
                {operating_hours}
              </span>
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          {phone && (
            <a
              href={`tel:${phone}`}
              aria-label={`${messages.centres.callCta} ${name}`}
              className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500"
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
              className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-red-600 px-4 text-sm font-medium text-white transition-colors hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500"
            >
              {messages.centres.directionsCta}
              <ExternalLink aria-hidden className="size-4" />
            </a>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
