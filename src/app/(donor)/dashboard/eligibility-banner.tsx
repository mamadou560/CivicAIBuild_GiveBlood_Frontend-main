import { CheckCircle2, Clock } from "lucide-react";

import { cn } from "@/lib/utils";
import { messages } from "@/lib/i18n/messages";

export interface EligibilityBannerProps {
  nextEligibleDate: string | null | undefined;
}

/**
 * Green "You can donate" when the next eligible date is null or in the past;
 * amber "Wait until {date}" otherwise. Computed client-side from the donor's
 * next_eligible_date per plan Phase 4.
 */
export function EligibilityBanner({
  nextEligibleDate,
}: EligibilityBannerProps) {
  const waitUntil = parseWaitDate(nextEligibleDate);
  const canDonate = waitUntil === null;

  return (
    <div
      role="status"
      className={cn(
        "flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium",
        canDonate
          ? "bg-green-50 text-green-800 ring-1 ring-green-200"
          : "bg-amber-50 text-amber-800 ring-1 ring-amber-200",
      )}
    >
      {canDonate ? (
        <CheckCircle2 aria-hidden className="size-5 shrink-0 text-green-600" />
      ) : (
        <Clock aria-hidden className="size-5 shrink-0 text-amber-600" />
      )}
      <span>
        {canDonate
          ? messages.dashboard.eligibleYes
          : messages.dashboard.eligibleWait(formatDate(waitUntil))}
      </span>
    </div>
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

function formatDate(date: Date): string {
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
