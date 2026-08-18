import { cn } from "@/lib/utils";
import { messages } from "@/lib/i18n/messages";

export type BloodRequestStatus =
  | "open"
  | "partially_fulfilled"
  | "fulfilled"
  | "expired"
  | "cancelled";

const STYLES: Record<BloodRequestStatus, string> = {
  open: "bg-sky-50 text-sky-800 ring-sky-200",
  partially_fulfilled: "bg-amber-50 text-amber-800 ring-amber-200",
  fulfilled: "bg-green-50 text-green-800 ring-green-200",
  expired: "bg-slate-100 text-slate-700 ring-slate-200",
  cancelled: "bg-slate-100 text-slate-600 ring-slate-200",
};

export interface RequestStatusBadgeProps {
  status: BloodRequestStatus;
  className?: string;
}

export function RequestStatusBadge({
  status,
  className,
}: RequestStatusBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1",
        STYLES[status],
        className,
      )}
    >
      {messages.hospital.requests.statusLabel[status]}
    </span>
  );
}
