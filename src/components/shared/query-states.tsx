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

export function EmptyState({
  message,
  icon,
  action,
  className,
}: {
  message: string;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border px-6 py-10 text-center",
        className,
      )}
    >
      <span className="inline-flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
        {icon ?? <Inbox aria-hidden className="size-5" />}
      </span>
      <p className="max-w-sm text-sm text-muted-foreground">{message}</p>
      {action}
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
