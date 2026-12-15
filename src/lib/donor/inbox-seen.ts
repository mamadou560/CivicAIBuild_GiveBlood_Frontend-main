"use client";

import { useCallback, useSyncExternalStore } from "react";

/** Per-device "last read" marker for the donor inbox. Not sensitive. */
const keyFor = (donorId: number) => `giveblood-inbox-seen-${donorId}`;
const listeners = new Set<() => void>();

function read(donorId: number | null): string | null {
  if (donorId == null) return null;
  try {
    return window.localStorage.getItem(keyFor(donorId));
  } catch {
    return null;
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function useInboxSeen(donorId: number | null) {
  const seenAt = useSyncExternalStore(
    subscribe,
    () => read(donorId),
    () => null,
  );

  const markAllRead = useCallback(() => {
    if (donorId == null) return;
    try {
      window.localStorage.setItem(keyFor(donorId), new Date().toISOString());
    } catch {
      /* storage blocked: unread markers just stay */
    }
    for (const l of listeners) l();
  }, [donorId]);

  return { seenAt, markAllRead };
}
