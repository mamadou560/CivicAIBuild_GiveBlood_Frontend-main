import { cn } from "@/lib/utils";
import { messages } from "@/lib/i18n/messages";
import type { DonorResponseDisplayStatus } from "@/lib/supabase/staff-responses";

const STYLES: Record<DonorResponseDisplayStatus, string> = {
  accepted: "bg-green-50 text-green-800 ring-green-200",
  en_route: "bg-sky-50 text-sky-800 ring-sky-200",
  no_show: "bg-slate-100 text-slate-700 ring-slate-200",
  arrived: "bg-sky-50 text-sky-800 ring-sky-200",
  donated: "bg-red-50 text-red-800 ring-red-200",
  declined: "bg-slate-100 text-slate-700 ring-slate-200",
  no_response: "bg-amber-50 text-amber-800 ring-amber-200",
};

export interface ResponseStatusBadgeProps {
  status: DonorResponseDisplayStatus;
  className?: string;
}

export function ResponseStatusBadge({
  status,
  className,
}: ResponseStatusBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-sm px-2.5 py-0.5 text-xs font-semibold ring-1",
        STYLES[status],
        className,
      )}
    >
      {messages.hospital.requests.responseStatus[status]}
    </span>
  );
}
