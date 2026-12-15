import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export function StatCard({
  label,
  value,
  hint,
  className,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "surface flex flex-col rounded-md p-5",
        className,
      )}
    >
      <p className="label-mono">{label}</p>
      <p className="mt-3 font-display text-[2rem] leading-none font-bold tracking-[-0.03em] text-foreground tabular-nums">
        {value}
      </p>
      {hint ? (
        <p className="mt-2 text-sm text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}
