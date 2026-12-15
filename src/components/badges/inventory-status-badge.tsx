import { cn } from "@/lib/utils";
import { messages } from "@/lib/i18n/messages";
import type { InventoryStatus } from "@/lib/supabase/staff-inventory";

const STYLES: Record<InventoryStatus, string> = {
  ok: "bg-green-50 text-green-800 ring-green-200",
  low: "bg-amber-50 text-amber-800 ring-amber-200",
  critical: "bg-red-50 text-red-800 ring-red-200",
  empty: "bg-foreground text-background ring-foreground",
};

export interface InventoryStatusBadgeProps {
  status: InventoryStatus;
  className?: string;
}

export function InventoryStatusBadge({
  status,
  className,
}: InventoryStatusBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1",
        STYLES[status],
        className,
      )}
    >
      {messages.hospital.inventory.statusLabel[status]}
    </span>
  );
}
