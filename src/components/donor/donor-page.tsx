import type { ReactNode } from "react";

import { DashboardHeader } from "@/components/ui/dashboard-header";
import { cn } from "@/lib/utils";

/** Standard frame for donor pages: centred column with a page header. */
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
        "mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 pt-8 pb-6 md:px-6",
        className,
      )}
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <DashboardHeader title={title} description={description} />
        {actions}
      </div>
      {children}
    </section>
  );
}
