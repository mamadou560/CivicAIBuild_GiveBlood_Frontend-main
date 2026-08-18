"use client";

import Link from "next/link";
import { Bell, ChevronRight, Crosshair, RefreshCw } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

import { ActiveRequestRow } from "@/components/donor/active-request-row";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { messages } from "@/lib/i18n/messages";
import { donorKeys, useActiveRequests } from "@/lib/queries/donor";
import { cardAccentProps, cardDelayStyle, cardMotionClass } from "./card-motion";

const DASHBOARD_PREVIEW_COUNT = 3;

export function ActiveRequests() {
  const queryClient = useQueryClient();
  const { data, isPending, isError, isFetching } = useActiveRequests();
  const preview = data?.slice(0, DASHBOARD_PREVIEW_COUNT) ?? [];

  return (
    <section
      className={cardMotionClass(
        "flex h-full flex-col rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-5",
      )}
      style={cardDelayStyle(160)}
      {...cardAccentProps("red")}
      aria-labelledby="active-requests-title"
    >
      <div className="flex items-center justify-between gap-3">
        <h2
          id="active-requests-title"
          className="text-lg font-semibold text-slate-900"
        >
          {messages.dashboard.activeRequestsTitle}
        </h2>
        <Link
          href="/requests"
          className="shrink-0 text-sm font-medium text-red-600 transition-colors hover:text-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500"
        >
          {messages.dashboard.activeRequestsViewAll}
        </Link>
      </div>

      <div className="mt-4 flex flex-1 flex-col">
        {isPending ? (
          <div className="flex flex-col gap-2.5">
            <Skeleton className="h-18 w-full rounded-xl" />
            <Skeleton className="h-18 w-full rounded-xl" />
            <Skeleton className="h-18 w-full rounded-xl" />
          </div>
        ) : isError ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-xl bg-slate-50 px-4 py-8 text-center">
            <p className="text-sm text-slate-600">
              {messages.dashboard.activeRequestsError}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-11"
              disabled={isFetching}
              onClick={() =>
                queryClient.invalidateQueries({
                  queryKey: donorKeys.activeRequests,
                })
              }
            >
              <RefreshCw aria-hidden className="mr-2 size-4" />
              {messages.dashboard.activeRequestsRetry}
            </Button>
          </div>
        ) : preview.length > 0 ? (
          <ul className="flex flex-col gap-2.5">
            {preview.map((request) => (
              <li key={request.id}>
                <ActiveRequestRow request={request} />
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-xl bg-slate-50 px-4 py-8 text-center">
            <Bell aria-hidden className="size-8 text-slate-400" />
            <p className="text-sm font-medium text-slate-700">
              {messages.dashboard.activeRequestsEmpty}
            </p>
            <p className="text-xs text-slate-500">
              {messages.dashboard.activeRequestsEmptyHint}
            </p>
          </div>
        )}
      </div>

      <Link
        href="/requests"
        className="mt-4 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-red-50 px-4 text-sm font-medium text-red-600 transition-colors hover:bg-red-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500"
      >
        <Crosshair aria-hidden className="size-4" />
        <span className="flex-1 text-center">
          {messages.dashboard.activeRequestsFindMore}
        </span>
        <ChevronRight aria-hidden className="size-4" />
      </Link>
    </section>
  );
}
