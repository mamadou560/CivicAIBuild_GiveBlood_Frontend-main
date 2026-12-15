import type { CSSProperties } from "react";

import { cn } from "@/lib/utils";

export type CardAccent = "red" | "green" | "sky" | "amber" | "slate";

/** Shared enter/hover motion for donor dashboard cards (CSS in globals.css). */
export const dashboardCardClass =
  "card-accent rounded-xl border border-border bg-card shadow-sm";

export function cardMotionClass(className?: string) {
  return cn("dashboard-card-motion", dashboardCardClass, className);
}

export function cardDelayStyle(delayMs: number): CSSProperties {
  return { ["--card-delay" as string]: `${delayMs}ms` };
}

export function cardAccentProps(accent: CardAccent) {
  return { "data-accent": accent } as const;
}
