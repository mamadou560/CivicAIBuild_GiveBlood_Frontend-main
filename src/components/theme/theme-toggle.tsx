"use client";

import { Monitor, Moon, Sun } from "lucide-react";

import { messages } from "@/lib/i18n/messages";
import { useTheme } from "@/lib/theme/theme";
import { cn } from "@/lib/utils";

const OPTIONS = [
  { value: "light", label: messages.theme.light, Icon: Sun },
  { value: "system", label: messages.theme.system, Icon: Monitor },
  { value: "dark", label: messages.theme.dark, Icon: Moon },
] as const;

/** Three-way Light / System / Dark control for sidebars and settings. */
export function ThemeSegmented({
  labeled = false,
  className,
}: {
  /** Show text next to the icons (settings page). */
  labeled?: boolean;
  className?: string;
}) {
  const { preference, setPreference } = useTheme();

  return (
    <div
      role="radiogroup"
      aria-label={messages.theme.label}
      className={cn(
        "grid grid-cols-3 gap-1 rounded-xl bg-foreground/5 p-1",
        className,
      )}
    >
      {OPTIONS.map(({ value, label, Icon }) => {
        const selected = preference === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={labeled ? undefined : label}
            title={labeled ? undefined : label}
            onClick={() => setPreference(value)}
            className={cn(
              "inline-flex h-11 items-center justify-center gap-2 rounded-lg text-sm font-medium text-muted-foreground transition-all outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              selected
                ? "bg-card text-foreground shadow-sm"
                : "hover:text-foreground",
            )}
          >
            <Icon aria-hidden className="size-4" />
            {labeled ? <span>{label}</span> : null}
          </button>
        );
      })}
    </div>
  );
}

/** Compact icon button that flips between light and dark. */
export function ThemeIconButton({
  variant = "glass",
  className,
}: {
  variant?: "glass" | "plain";
  className?: string;
}) {
  const { resolved, setPreference } = useTheme();
  const isDark = resolved === "dark";
  const label = isDark ? messages.theme.switchToLight : messages.theme.switchToDark;

  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={() => setPreference(isDark ? "light" : "dark")}
      className={cn(
        "inline-flex size-11 items-center justify-center rounded-full text-foreground transition-transform outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-95",
        variant === "glass" ? "glass" : "rounded-xl hover:bg-foreground/5",
        className,
      )}
    >
      {isDark ? (
        <Sun aria-hidden className="size-5" />
      ) : (
        <Moon aria-hidden className="size-5" />
      )}
    </button>
  );
}
