import { cn } from "@/lib/utils";
import { messages } from "@/lib/i18n/messages";

export interface AvailabilityBadgeProps {
  available: boolean;
  className?: string;
}

export function AvailabilityBadge({ available, className }: AvailabilityBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium",
        available ? "bg-green-50 text-green-700" : "bg-slate-100 text-slate-600",
        className,
      )}
    >
      <span
        aria-hidden
        className={cn(
          "size-1.5 rounded-full",
          available ? "bg-green-600" : "bg-slate-400",
        )}
      />
      {available ? messages.availability.available : messages.availability.unavailable}
    </span>
  );
}
