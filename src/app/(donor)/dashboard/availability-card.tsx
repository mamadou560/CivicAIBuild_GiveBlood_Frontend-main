"use client";

import { useId } from "react";
import { Activity } from "lucide-react";
import { toast } from "sonner";

import { Switch } from "@/components/ui/switch";
import { messages } from "@/lib/i18n/messages";
import { useAvailabilityMutation } from "@/lib/queries/donor";
import { cn } from "@/lib/utils";

export interface AvailabilityCardProps {
  isAvailable: boolean;
  /** Summary card for dashboard; compact row for profile. */
  variant?: "compact" | "summary";
  nextEligibleDate?: string | null;
  className?: string;
  style?: React.CSSProperties;
  "data-accent"?: "red" | "green" | "sky" | "amber" | "slate";
}

export function AvailabilityCard({
  isAvailable,
  variant = "compact",
  nextEligibleDate,
  className,
  style,
  "data-accent": dataAccent,
}: AvailabilityCardProps) {
  const labelId = useId();
  const helpId = useId();
  const mutation = useAvailabilityMutation();

  const handleChange = (next: boolean) => {
    mutation.mutate(next, {
      onError: () => {
        toast.error(messages.errors.genericTitle, {
          description: messages.errors.genericBody,
        });
      },
    });
  };

  const eligibilitySubtext = eligibilityCopy(nextEligibleDate);
  const accent = dataAccent ?? "red";

  if (variant === "summary") {
    return (
      <article
        className={cn(
          "flex flex-col gap-3 rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200",
          className,
        )}
        style={style}
        data-accent={accent}
      >
        <div className="flex items-start justify-between gap-2">
          <span
            id={labelId}
            className="text-sm font-medium text-slate-600"
          >
            {messages.dashboard.availabilityStatusLabel}
          </span>
          <span
            className={cn(
              "inline-flex size-10 items-center justify-center rounded-full",
              isAvailable
                ? "bg-red-50 text-red-600"
                : "bg-slate-100 text-slate-500",
            )}
          >
            <Activity aria-hidden className="size-5" />
          </span>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <span className="inline-flex items-center gap-2">
              <span
                className={cn(
                  "text-xl font-bold tracking-tight",
                  isAvailable ? "text-red-700" : "text-slate-700",
                )}
              >
                {isAvailable
                  ? messages.dashboard.availabilityAvailable
                  : messages.dashboard.availabilityUnavailable}
              </span>
              <span
                aria-hidden
                className={cn(
                  "size-2 shrink-0 rounded-full",
                  isAvailable ? "bg-red-600" : "bg-slate-400",
                )}
              />
            </span>
            <span id={helpId} className="text-sm text-slate-600">
              {eligibilitySubtext}
            </span>
          </div>
          <Switch
            aria-labelledby={labelId}
            aria-describedby={helpId}
            checked={isAvailable}
            disabled={mutation.isPending}
            onCheckedChange={handleChange}
          />
        </div>
      </article>
    );
  }

  return (
    <div
      className={cn(
        "flex items-start justify-between gap-4 rounded-xl px-4 py-4 ring-1 transition-colors",
        isAvailable ? "bg-red-50 ring-red-100" : "bg-slate-50 ring-slate-200",
      )}
    >
      <div className="flex flex-col gap-1">
        <span id={labelId} className="text-sm font-semibold text-slate-900">
          {messages.dashboard.availabilityTitle}
        </span>
        <span id={helpId} className="text-xs text-slate-600">
          {isAvailable
            ? messages.dashboard.availabilityHelpOn
            : messages.dashboard.availabilityHelpOff}
        </span>
      </div>
      <Switch
        aria-labelledby={labelId}
        aria-describedby={helpId}
        checked={isAvailable}
        disabled={mutation.isPending}
        onCheckedChange={handleChange}
        className="mt-0.5"
      />
    </div>
  );
}

function eligibilityCopy(nextEligibleDate: string | null | undefined): string {
  const waitUntil = parseWaitDate(nextEligibleDate);
  if (!waitUntil) return messages.dashboard.eligibleYes;
  return messages.dashboard.eligibleWait(
    waitUntil.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    }),
  );
}

function parseWaitDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return parsed.getTime() > today.getTime() ? parsed : null;
}
