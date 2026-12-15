"use client";

import { Droplet } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";
import { messages } from "@/lib/i18n/messages";
import { useDonations } from "@/lib/queries/donor";
import { cn } from "@/lib/utils";

export function DonationHistory({ className }: { className?: string }) {
  const { data, isLoading, isError } = useDonations();
  const records =
    data && data.length > 0
      ? [...data].sort(
          (a, b) =>
            new Date(b.donated_at ?? 0).getTime() -
            new Date(a.donated_at ?? 0).getTime(),
        )
      : [];

  return (
    <section className={cn("flex min-w-0 flex-col gap-4", className)}>
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold text-foreground">
          {messages.profile.donationHistoryTitle}
        </h2>
      </div>

      {isLoading && (
        <div className="grid grid-cols-1 gap-3">
          <Skeleton className="h-28 w-full rounded-xl" />
          <Skeleton className="h-28 w-full rounded-xl" />
        </div>
      )}

      {!isLoading && isError && (
        <p className="card-accent rounded-xl border border-border bg-card px-4 py-10 text-center text-sm text-muted-foreground shadow-sm">
          {messages.profile.donationHistoryError}
        </p>
      )}

      {!isLoading && !isError && records.length === 0 && (
        <p className="card-accent rounded-xl border border-border bg-card px-4 py-12 text-center text-sm text-muted-foreground shadow-sm">
          {messages.profile.donationHistoryEmpty}
        </p>
      )}

      {!isLoading && !isError && records.length > 0 && (
        <ol className="grid grid-cols-1 gap-3">
          {records.map((record) => (
            <li
              key={record.id ?? `${record.hospital_name}-${record.donated_at}`}
              className="min-w-0"
            >
              <article className="card-accent flex h-full flex-col gap-3 rounded-xl border border-border bg-card p-4 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-base font-semibold text-foreground">
                    {formatDate(record.donated_at)}
                  </p>
                  <span
                    aria-hidden
                    className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-subtle text-primary"
                  >
                    <Droplet className="size-4" />
                  </span>
                </div>
                <p className="text-sm text-foreground">
                  {record.hospital_name ?? "Donation"}
                </p>
                {record.blood_type ? (
                  <span className="inline-flex w-fit rounded-full bg-primary-subtle px-2.5 py-1 text-xs font-semibold text-foreground">
                    {record.blood_type}
                  </span>
                ) : null}
              </article>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function formatDate(value: string | undefined): string {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
