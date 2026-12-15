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
        className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-[0_1px_2px_rgb(127_29_29/0.3),0_6px_14px_-6px_rgb(166_27_27/0.6)]"
      >
        <Droplets className="size-[1.15rem]" />
      </span>
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="text-[0.9375rem] font-semibold tracking-tight text-foreground">
          {messages.app.name}
        </span>
        {caption ? (
          <span className="truncate text-xs text-muted-foreground">
            {caption}
          </span>
        ) : null}
      </span>
    </span>
  );
}
