import { cn } from "@/lib/utils";
import type { BloodTypeOrUnknown, BloodTypeWithAny } from "@/lib/constants/blood-types";

export interface BloodTypeBadgeProps {
  type: BloodTypeOrUnknown | BloodTypeWithAny;
  className?: string;
  size?: "sm" | "md" | "lg";
}

/**
 * Single red-600 badge for every blood type (DS §7). No per-type color coding.
 * "unknown" falls back to a neutral badge so donors who haven't been verified
 * aren't surfaced with a misleading type.
 */
export function BloodTypeBadge({ type, className, size = "md" }: BloodTypeBadgeProps) {
  const sizing =
    size === "lg"
      ? "px-4 py-1.5 text-base"
      : size === "sm"
        ? "px-2.5 py-0.5 text-xs"
        : "px-3 py-1 text-sm";
  const palette =
    type === "unknown"
      ? "bg-slate-200 text-slate-700"
      : "bg-red-600 text-white";
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full font-semibold",
        sizing,
        palette,
        className,
      )}
    >
      {type === "unknown" ? "?" : type}
    </span>
  );
}
