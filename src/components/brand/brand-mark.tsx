import { Droplets } from "lucide-react";

import { messages } from "@/lib/i18n/messages";
import { cn } from "@/lib/utils";

/** App icon tile + wordmark. `caption` adds a small line under the name. */
export function BrandMark({
  caption,
  className,
}: {
  caption?: string;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span
        aria-hidden
        className="inline-flex size-9 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground"
      >
        <Droplets className="size-[1.15rem]" />
      </span>
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="font-display text-[0.9375rem] font-bold tracking-[-0.02em] text-foreground">
          {messages.app.name}
        </span>
        {caption ? (
          <span className="label-mono max-w-[11rem] tracking-[0.1em] whitespace-normal">
            {caption}
          </span>
        ) : null}
      </span>
    </span>
  );
}
