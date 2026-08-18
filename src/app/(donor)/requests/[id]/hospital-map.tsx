"use client";

import { ExternalLink } from "lucide-react";

import { messages } from "@/lib/i18n/messages";

export interface HospitalMapProps {
  hospitalName: string;
  latitude: number;
  longitude: number;
}

const BBOX_DELTA = 0.01;

export function HospitalMap({
  hospitalName,
  latitude,
  longitude,
}: HospitalMapProps) {
  const west = longitude - BBOX_DELTA;
  const south = latitude - BBOX_DELTA;
  const east = longitude + BBOX_DELTA;
  const north = latitude + BBOX_DELTA;

  const embedSrc = `https://www.openstreetmap.org/export/embed.html?bbox=${west}%2C${south}%2C${east}%2C${north}&layer=mapnik&marker=${latitude}%2C${longitude}`;
  const directionsHref = `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`;

  return (
    <div className="flex flex-col gap-2">
      <div className="overflow-hidden rounded-xl ring-1 ring-foreground/10">
        <iframe
          title={messages.request.mapLabel(hospitalName)}
          src={embedSrc}
          loading="lazy"
          referrerPolicy="no-referrer"
          className="block h-44 w-full border-0"
        />
      </div>
      <a
        href={directionsHref}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500"
      >
        {messages.request.directions}
        <ExternalLink aria-hidden className="size-4" />
      </a>
    </div>
  );
}
