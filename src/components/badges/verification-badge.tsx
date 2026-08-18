import { CheckCircle2, ShieldAlert } from "lucide-react";

import { cn } from "@/lib/utils";
import { messages } from "@/lib/i18n/messages";

export interface VerificationBadgeProps {
  verified: boolean;
  className?: string;
}

export function VerificationBadge({ verified, className }: VerificationBadgeProps) {
  const Icon = verified ? CheckCircle2 : ShieldAlert;
  const label = verified ? messages.verification.verified : messages.verification.unverified;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium",
        verified ? "bg-green-50 text-green-700" : "bg-slate-100 text-slate-700",
        className,
      )}
    >
      <Icon aria-hidden className="size-3" />
      {label}
    </span>
  );
}
