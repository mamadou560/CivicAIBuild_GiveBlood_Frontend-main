"use client";

import * as React from "react";
import { MapPin, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { messages } from "@/lib/i18n/messages";

export interface GpsCoords {
  latitude: number;
  longitude: number;
}

export interface GpsPromptProps {
  onAllow: (coords: GpsCoords) => void;
  onSkip: () => void;
}

export function GpsPrompt({ onAllow, onSkip }: GpsPromptProps) {
  const [requesting, setRequesting] = React.useState(false);
  const [denied, setDenied] = React.useState(false);

  const handleAllow = async () => {
    if (typeof window === "undefined" || !("geolocation" in navigator)) {
      onSkip();
      return;
    }
    setRequesting(true);
    setDenied(false);
    try {
      const coords = await new Promise<GpsCoords>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(
          (pos) =>
            resolve({
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
            }),
          (err) => reject(err),
          { enableHighAccuracy: false, timeout: 10_000, maximumAge: 60_000 },
        );
      });
      onAllow(coords);
    } catch {
      setDenied(true);
    } finally {
      setRequesting(false);
    }
  };

  return (
    <section
      aria-labelledby="gps-prompt-title"
      className="flex flex-col items-center gap-4 rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm"
    >
      <span className="flex size-12 items-center justify-center rounded-full bg-red-50 text-red-600">
        <MapPin aria-hidden className="size-6" />
      </span>
      <div className="flex flex-col gap-2">
        <h2 id="gps-prompt-title" className="text-lg font-semibold text-slate-900">
          {messages.register.gpsPromptTitle}
        </h2>
        <p className="text-sm text-slate-600">{messages.register.gpsPromptBody}</p>
        {denied && (
          <p role="status" className="text-sm text-slate-500">
            We couldn&apos;t read your location. You can skip and still get alerts for your
            city.
          </p>
        )}
      </div>
      <div className="flex w-full flex-col gap-2">
        <Button
          type="button"
          onClick={handleAllow}
          disabled={requesting}
          className="h-11 bg-primary text-primary-foreground hover:bg-primary/90"
        >
          {requesting ? (
            <>
              <Loader2 aria-hidden className="mr-2 size-4 animate-spin" />
              Requesting…
            </>
          ) : (
            messages.register.gpsAllow
          )}
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={onSkip}
          className="h-11 text-slate-600"
        >
          {messages.register.gpsSkip}
        </Button>
      </div>
    </section>
  );
}
