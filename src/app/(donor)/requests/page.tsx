"use client";

import Link from "next/link";
import { Bell, Droplets, RefreshCw } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

import { ActiveRequestRow } from "@/components/donor/active-request-row";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { RequireAuth } from "@/lib/auth/require-auth";
import { useAlertWaveHeartbeat } from "@/lib/alerts/use-wave-heartbeat";
import { messages } from "@/lib/i18n/messages";
import { donorKeys, useActiveRequests } from "@/lib/queries/donor";

export default function RequestsPage() {
  return (
    <RequireAuth fallback={<RequestsSkeleton />}>
      <RequestsContent />
    </RequireAuth>
  );
}

function RequestsContent() {
  const queryClient = useQueryClient();
  const { data, isPending, isError, isFetching } = useActiveRequests();
  useAlertWaveHeartbeat();

  return (
    <div className="dashboard-surface min-h-full">
    <section className="flex w-full flex-1 flex-col gap-5 px-4 pt-8 pb-6 sm:px-6 md:px-8 2xl:px-10">
      <header className="flex flex-col gap-4">
        <Link
          href="/dashboard"
          className="flex w-fit items-center gap-2 text-brand transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          aria-label={messages.app.name}
        >
          <Droplets aria-hidden className="size-6" />
          <span className="text-sm font-semibold">{messages.app.name}</span>
        </Link>
        <div className="flex flex-col gap-1">
          <h1 className="page-title text-foreground">
            {messages.requestsList.title}
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            {messages.requestsList.subtitle}
          </p>
        </div>
      </header>

      {isPending ? (
        <div className="flex flex-col gap-2.5">
          <Skeleton className="h-18 w-full rounded-xl" />
          <Skeleton className="h-18 w-full rounded-xl" />
          <Skeleton className="h-18 w-full rounded-xl" />
          <Skeleton className="h-18 w-full rounded-xl" />
        </div>
      ) : isError ? (
        <div className="flex w-full flex-col items-center justify-center gap-3 rounded-xl border border-border bg-card px-4 py-10 text-center shadow-sm">
          <p className="text-sm text-muted-foreground">
            {messages.dashboard.activeRequestsError}
          </p>
          <Button
            type="button"
            variant="outline"
            className="h-11 border-border bg-card text-primary hover:bg-primary-subtle"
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
      ) : data && data.length > 0 ? (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {data.map((request) => (
            <li key={request.id} className="min-w-0">
              <ActiveRequestRow request={request} variant="card" />
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 py-12 text-center shadow-sm">
          <span className="inline-flex size-12 items-center justify-center rounded-full bg-slate-100 text-muted-foreground">
            <Bell aria-hidden className="size-6" />
          </span>
          <p className="text-sm font-medium text-foreground">
            {messages.dashboard.activeRequestsEmpty}
          </p>
          <p className="max-w-sm text-sm text-muted-foreground">
            {messages.dashboard.activeRequestsEmptyHint}
          </p>
        </div>
      )}
    </section>
    </div>
  );
}

function RequestsSkeleton() {
  return (
    <section className="flex w-full flex-1 flex-col gap-5 px-4 pt-8 pb-6 sm:px-6 md:px-8 2xl:px-10">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-72" />
      </div>
      <div className="flex flex-col gap-2.5">
        <Skeleton className="h-18 w-full rounded-xl" />
        <Skeleton className="h-18 w-full rounded-xl" />
        <Skeleton className="h-18 w-full rounded-xl" />
        <Skeleton className="h-18 w-full rounded-xl" />
      </div>
    </section>
  );
}
