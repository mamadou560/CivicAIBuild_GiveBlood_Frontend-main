import type { ReactNode } from "react";

import { DashboardHeader } from "@/components/ui/dashboard-header";
import { messages } from "@/lib/i18n/messages";
import { cn } from "@/lib/utils";

/** Standard frame for donor pages: fills the content area, with a page header. */
export function DonorPage({
  title,
  description,
  actions,
  children,
  className,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "flex w-full flex-1 flex-col gap-6 px-4 pt-8 pb-6 sm:px-6 md:px-8 2xl:px-10",
        className,
      )}
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <DashboardHeader eyebrow={messages.app.name} title={title} description={description} />
        {actions}
      </div>
      {children}
    </section>
  );
}
