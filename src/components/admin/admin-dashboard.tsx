"use client";

import { useState, useTransition } from "react";
import { Loader2, RefreshCw } from "lucide-react";

import { AdminDashboardCharts } from "@/components/admin/admin-dashboard-charts";
import { AdminInventoryHeatmap } from "@/components/admin/admin-inventory-heatmap";
import { AdminStatCards } from "@/components/admin/admin-stat-cards";
import { Button } from "@/components/ui/button";
import { messages } from "@/lib/i18n/messages";
import {
  useAdminInventory,
  useAdminStatsOverview,
  useRefreshAdminDashboard,
} from "@/lib/queries/admin";

export function AdminDashboard() {
  const overviewQuery = useAdminStatsOverview();
  const inventoryQuery = useAdminInventory();
  const refresh = useRefreshAdminDashboard();
  const [isPending, startTransition] = useTransition();
  const [refreshing, setRefreshing] = useState(false);

  const isError = overviewQuery.isError || inventoryQuery.isError;
  const busy = refreshing || isPending;

  const onRefresh = () => {
    setRefreshing(true);
    startTransition(() => {
      void refresh().finally(() => setRefreshing(false));
    });
  };

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            {messages.admin.dashboard.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {messages.admin.dashboard.description}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          className="h-11 shrink-0"
          onClick={onRefresh}
          disabled={busy}
        >
          {busy ? (
            <Loader2 aria-hidden className="mr-2 size-4 animate-spin" />
          ) : (
            <RefreshCw aria-hidden className="mr-2 size-4" />
          )}
          {messages.admin.dashboard.refresh}
        </Button>
      </header>

      {isError ? (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800 ring-1 ring-red-100 sm:flex-row sm:items-center sm:justify-between"
        >
          <p>{messages.admin.dashboard.loadError}</p>
          <Button
            type="button"
            variant="outline"
            className="h-11"
            onClick={onRefresh}
          >
            {messages.admin.dashboard.retry}
          </Button>
        </div>
      ) : null}

      <AdminStatCards
        overview={overviewQuery.data}
        isPending={overviewQuery.isPending}
      />

      <AdminDashboardCharts
        overview={overviewQuery.data}
        isPending={overviewQuery.isPending}
      />

      <AdminInventoryHeatmap
        inventory={inventoryQuery.data}
        isPending={inventoryQuery.isPending}
      />
    </div>
  );
}
