"use client";

import { Droplet } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";
import { messages } from "@/lib/i18n/messages";
import { useDonations } from "@/lib/queries/donor";

export function DonationHistory() {
  const { data, isLoading, isError } = useDonations();

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-sm font-semibold text-slate-900">
        {messages.profile.donationHistoryTitle}
      </h2>

      {isLoading && (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      )}

      {!isLoading && isError && (
        <p className="rounded-lg bg-slate-50 px-3 py-3 text-sm text-slate-600">
          {messages.profile.donationHistoryError}
        </p>
      )}

      {!isLoading && !isError && (data?.length ?? 0) === 0 && (
        <p className="rounded-lg bg-slate-50 px-3 py-3 text-sm text-slate-600">
          {messages.profile.donationHistoryEmpty}
        </p>
      )}

      {!isLoading && !isError && data && data.length > 0 && (
        <ol className="flex flex-col gap-2">
          {[...data]
            .sort(
              (a, b) =>
                new Date(b.donated_at ?? 0).getTime() -
                new Date(a.donated_at ?? 0).getTime(),
            )
            .map((d) => (
              <li
                key={d.id ?? `${d.hospital_name}-${d.donated_at}`}
                className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 py-3 text-sm"
              >
                <span
                  aria-hidden
                  className="flex size-9 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600"
                >
                  <Droplet className="size-4" />
                </span>
                <div className="flex flex-col">
                  <span className="font-medium text-slate-900">
                    {d.hospital_name ?? "Donation"}
                  </span>
                  <span className="text-xs text-slate-500">
                    {formatDate(d.donated_at)}
                  </span>
                </div>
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
