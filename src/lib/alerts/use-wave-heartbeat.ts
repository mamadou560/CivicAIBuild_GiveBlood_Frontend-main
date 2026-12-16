"use client";

import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";

const HEARTBEAT_MS = 60_000;

/**
 * While a dashboard is open and visible, ask the server to send any alert
 * waves that are due, then refresh queries if something went out.
 * Backs up the scheduled job, which can run late.
 */
export function useAlertWaveHeartbeat(enabled = true) {
  const queryClient = useQueryClient();

  React.useEffect(() => {
    if (!enabled) return;
    let cancelled = false;

    const tick = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/alerts/process-due", { method: "POST" });
        if (!res.ok) return;
        const body = (await res.json()) as { data?: { processed?: number } };
        if (!cancelled && (body.data?.processed ?? 0) > 0) {
          void queryClient.invalidateQueries();
        }
      } catch {
        // Network hiccup: the next tick retries.
      }
    };

    void tick();
    const id = window.setInterval(() => void tick(), HEARTBEAT_MS);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [enabled, queryClient]);
}
