import { Siren, Clock, Info } from "lucide-react";

import { cn } from "@/lib/utils";
import { messages } from "@/lib/i18n/messages";

type Urgency = "critical" | "urgent" | "routine";

const STYLES: Record<Urgency, { container: string; icon: React.ElementType }> = {
  critical: {
    container: "bg-red-600 text-white",
    icon: Siren,
  },
  urgent: {
    container: "bg-amber-500 text-white",
    icon: Clock,
  },
  routine: {
    container: "bg-sky-600 text-white",
    icon: Info,
  },
};

export interface UrgencyBadgeProps {
  urgency: Urgency;
  className?: string;
  size?: "sm" | "md";
}

export function UrgencyBadge({ urgency, className, size = "md" }: UrgencyBadgeProps) {
  const { container, icon: Icon } = STYLES[urgency];
  const label = messages.request.urgencyLabel[urgency];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full font-semibold uppercase tracking-wide",
        size === "sm" ? "px-2.5 py-0.5 text-xs" : "px-3 py-1 text-sm",
        container,
        className,
      )}
    >
      <Icon aria-hidden className={size === "sm" ? "size-3" : "size-4"} />
      {label}
    </span>
  );
}
