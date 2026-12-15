"use client";

import { messages } from "@/lib/i18n/messages";
import { cn } from "@/lib/utils";

export interface RangeOption {
  value: number | null;
  label: string;
}

export function rangeOptions(values: readonly (number | null)[]): RangeOption[] {
  return values.map((value) => ({
    value,
    label:
      value == null
        ? messages.pages.range.allTime
        : value >= 365
          ? messages.pages.range.year
          : messages.pages.range.days(value),
  }));
}

/** Segmented control for picking a reporting window. */
export function RangeSwitch({
  options,
  value,
  onChange,
  className,
}: {
  options: RangeOption[];
  value: number | null;
  onChange: (value: number | null) => void;
  className?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={messages.pages.range.label}
      className={cn("inline-flex flex-wrap gap-1 rounded-xl bg-foreground/5 p-1", className)}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.label}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(option.value)}
            className={cn(
              "inline-flex h-11 items-center rounded-lg px-3.5 text-sm font-medium whitespace-nowrap transition-all outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:h-9",
              selected
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
