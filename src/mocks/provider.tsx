"use client";

import { useEffect } from "react";

const ENABLED = process.env.NEXT_PUBLIC_USE_MOCKS === "true";

function canUseMockServiceWorker() {
  if (typeof window === "undefined") return false;
  if (!("serviceWorker" in navigator)) return false;
  // Service workers require a secure context (HTTPS or localhost).
  return window.isSecureContext;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error(`Timed out after ${ms}ms`));
    }, ms);
    promise.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        window.clearTimeout(timer);
        reject(error);
      },
    );
  });
}

/**
 * Starts MSW in the browser when NEXT_PUBLIC_USE_MOCKS=true.
 * Never blocks first paint — a hung service worker on phones used to
 * leave a blank page forever.
 */
export function MockServiceWorker({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    if (!ENABLED) return;
    let cancelled = false;

    (async () => {
      if (!canUseMockServiceWorker()) {
        console.warn(
          "[MSW] Skipped: not a secure context. Use localhost or HTTPS for mocks.",
        );
        return;
      }
      try {
        const { worker } = await import("@/mocks/browser");
        if (cancelled) return;
        await withTimeout(
          worker.start({
            serviceWorker: { url: "/mockServiceWorker.js" },
            onUnhandledRequest: "bypass",
          }),
          4000,
        );
      } catch (error) {
        console.warn("[MSW] Failed to start; continuing without mocks.", error);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  return <>{children}</>;
}
