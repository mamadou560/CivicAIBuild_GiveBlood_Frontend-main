"use client";

import type { ReactNode } from "react";
import { AlertTriangle, Inbox, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { messages } from "@/lib/i18n/messages";
import { cn } from "@/lib/utils";

export function ErrorState({
  message = messages.pages.common.loadError,
  onRetry,
  className,
}: {
  message?: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        "surface flex flex-col items-center gap-3 rounded-2xl px-6 py-10 text-center",
        className,
      )}
    >
      <span className="inline-flex size-11 items-center justify-center rounded-full bg-emergency-light text-emergency">
        <AlertTriangle aria-hidden className="size-5" />
      </span>
      <p className="text-sm text-foreground">{message}</p>
      {onRetry ? (
        <Button type="button" variant="outline" className="h-11" onClick={onRetry}>
          <RefreshCw aria-hidden />
          {messages.pages.common.retry}
        </Button>
      ) : null}
    </div>
  );
}

export type EmptyPreview = "bars" | "line" | "list" | "donut" | "grid";

/**
 * Empty state that still reads as a finished part of the page: a faint sketch
 * of what will appear here, a short title, what fills it, and a next step.
 */
export function EmptyState({
  title,
  message,
  icon,
  action,
  preview,
  className,
}: {
  title?: string;
  message: string;
  icon?: ReactNode;
  action?: ReactNode;
  preview?: EmptyPreview;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative isolate flex min-h-56 flex-1 flex-col items-center justify-center gap-3 overflow-hidden rounded-2xl border border-dashed border-border bg-muted/40 px-6 py-10 text-center",
        className,
      )}
    >
      {preview ? <PreviewSketch kind={preview} /> : null}
      <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-card text-muted-foreground shadow-[var(--elevation-1)] ring-1 ring-border">
        {icon ?? <Inbox aria-hidden className="size-5" />}
      </span>
      <div className="flex max-w-sm flex-col gap-1">
        {title ? (
          <p className="text-sm font-semibold text-foreground">{title}</p>
        ) : null}
        <p className="text-sm text-muted-foreground">{message}</p>
      </div>
      {action ? <div className="mt-1">{action}</div> : null}
    </div>
  );
}

const SKETCH_BARS = [38, 62, 46, 78, 54, 88, 66, 72, 50, 84, 60, 70];

/** Decorative outline of the content that will fill this space. */
function PreviewSketch({ kind }: { kind: EmptyPreview }) {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 -z-10 text-foreground/[0.06] [mask-image:radial-gradient(ellipse_at_center,transparent_18%,black_70%)]"
    >
      {kind === "bars" ? (
        <div className="absolute inset-x-6 bottom-6 top-10 flex items-end gap-2">
          {SKETCH_BARS.map((h, i) => (
            <span key={i} className="flex-1 rounded-t-md bg-current" style={{ height: `${h}%` }} />
          ))}
        </div>
      ) : kind === "line" ? (
        <svg className="absolute inset-x-0 bottom-4 h-3/4 w-full" viewBox="0 0 400 120" preserveAspectRatio="none">
          <path d="M0 95 C40 80 70 88 110 62 S180 70 220 44 S300 52 340 28 S380 30 400 18" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" />
          <path d="M0 110 C50 104 90 100 140 92 S230 90 270 76 S350 70 400 60" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" />
        </svg>
      ) : kind === "donut" ? (
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="size-48 rounded-full border-[22px] border-current" />
        </div>
      ) : kind === "grid" ? (
        <div className="absolute inset-6 grid grid-cols-6 gap-2">
          {Array.from({ length: 24 }).map((_, i) => (
            <span key={i} className="rounded-md bg-current" />
          ))}
        </div>
      ) : (
        <div className="absolute inset-x-6 top-6 bottom-6 flex flex-col gap-3">
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i} className="flex flex-1 items-center gap-3">
              <span className="size-8 shrink-0 rounded-full bg-current" />
              <span className="h-3 flex-1 rounded-full bg-current" />
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/** Section card with a title row and optional actions on the right. */
export function SectionCard({
  title,
  description,
  actions,
  children,
  className,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("surface flex flex-col gap-4 rounded-2xl p-5", className)}>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 className="text-base font-semibold tracking-tight text-foreground">{title}</h2>
          {description ? (
            <p className="text-sm text-muted-foreground">{description}</p>
          ) : null}
        </div>
        {actions}
      </header>
      {children}
    </section>
  );
}
