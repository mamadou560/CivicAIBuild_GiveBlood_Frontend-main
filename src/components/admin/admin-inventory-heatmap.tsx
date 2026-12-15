"use client";

import type { HospitalInventorySummary } from "@/lib/api/admin";
import {
  ADMIN_BLOOD_TYPES,
  HEATMAP_LEVEL_CLASS,
  heatmapStockLevel,
} from "@/lib/admin/dashboard-utils";
import { messages } from "@/lib/i18n/messages";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/query-states";
import { PackageOpen } from "lucide-react";

function formatUpdatedAt(value: string | undefined): string {
  if (!value) return messages.admin.dashboard.heatmapUpdatedUnknown;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return messages.admin.dashboard.heatmapUpdatedUnknown;
  }
  return messages.admin.dashboard.heatmapUpdated(date.toLocaleString());
}

export function AdminInventoryHeatmap({
  inventory,
  isPending,
}: {
  inventory: HospitalInventorySummary[] | undefined;
  isPending: boolean;
}) {
  const rows = [...(inventory ?? [])].sort((a, b) =>
    (a.hospital_name ?? "").localeCompare(b.hospital_name ?? ""),
  );

  return (
    <section
      className="card-accent rounded-xl bg-card p-4 shadow-sm ring-1 ring-slate-200"
      aria-labelledby="admin-heatmap-title"
    >
      <header className="mb-3 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2
            id="admin-heatmap-title"
            className="text-base font-semibold text-slate-900"
          >
            {messages.admin.dashboard.heatmapTitle}
          </h2>
          <p className="text-xs text-slate-500">
            {messages.admin.dashboard.heatmapDescription}
          </p>
        </div>
        <ul className="flex flex-wrap gap-2 text-xs text-slate-600">
          {(
            [
              ["ok", messages.admin.dashboard.heatmapLegendOk],
              ["low", messages.admin.dashboard.heatmapLegendLow],
              ["critical", messages.admin.dashboard.heatmapLegendCritical],
              ["empty", messages.admin.dashboard.heatmapLegendEmpty],
            ] as const
          ).map(([level, label]) => (
            <li key={level} className="inline-flex items-center gap-1.5">
              <span
                aria-hidden
                className={`inline-block size-3 rounded-sm ${HEATMAP_LEVEL_CLASS[level]}`}
              />
              {label}
            </li>
          ))}
        </ul>
      </header>

      {isPending ? (
        <Skeleton className="h-64 w-full" />
      ) : rows.length === 0 ? (
        <EmptyState
          preview="grid"
          icon={<PackageOpen aria-hidden className="size-5" />}
          title={messages.pages.empty.heatmapTitle}
          message={messages.pages.empty.heatmapBody}
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[40rem] border-collapse text-sm">
            <caption className="sr-only">
              {messages.admin.dashboard.heatmapCaption}
            </caption>
            <thead>
              <tr className="border-b border-slate-200 text-left">
                <th
                  scope="col"
                  className="sticky left-0 bg-card px-2 py-2 font-medium text-slate-700"
                >
                  {messages.admin.dashboard.heatmapHospitalCol}
                </th>
                {ADMIN_BLOOD_TYPES.map((type) => (
                  <th
                    key={type}
                    scope="col"
                    className="px-1 py-2 text-center font-medium text-slate-700"
                  >
                    {type}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const byType = new Map(
                  (row.inventory ?? []).map((item) => [
                    item.blood_type,
                    item,
                  ]),
                );
                return (
                  <tr
                    key={row.hospital_id ?? row.hospital_name}
                    className="border-b border-slate-100"
                  >
                    <th
                      scope="row"
                      className="sticky left-0 bg-card px-2 py-2 text-left font-medium text-slate-900"
                    >
                      <span className="block truncate max-w-[12rem]">
                        {row.hospital_name ?? "—"}
                      </span>
                      <span className="block text-xs font-normal text-slate-500">
                        {row.city ?? ""}
                      </span>
                    </th>
                    {ADMIN_BLOOD_TYPES.map((type) => {
                      const item = byType.get(type);
                      const units = item?.units_available ?? 0;
                      const level = heatmapStockLevel(units);
                      const title = formatUpdatedAt(item?.updated_at);
                      return (
                        <td key={type} className="px-1 py-1.5 text-center">
                          <span
                            title={title}
                            className={`inline-flex min-w-9 items-center justify-center rounded-md px-2 py-1 text-xs font-semibold tabular-nums ${HEATMAP_LEVEL_CLASS[level]}`}
                          >
                            {units}
                            <span className="sr-only">
                              {` ${type}, ${messages.admin.dashboard.heatmapLevelLabel[level]}, ${title}`}
                            </span>
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
