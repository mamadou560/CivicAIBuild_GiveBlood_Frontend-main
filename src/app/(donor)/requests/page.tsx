"use client";

import { Bell, RefreshCw } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

import { ActiveRequestRow } from "@/components/donor/active-request-row";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { RequireAuth } from "@/lib/auth/require-auth";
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

  return (
    <section className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 py-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold text-slate-900 md:text-3xl">
          {messages.requestsList.title}
        </h1>
        <p className="text-sm text-slate-600">{messages.requestsList.subtitle}</p>
      </header>

      {isPending ? (
        <div className="flex flex-col gap-2.5">
          <Skeleton className="h-18 w-full rounded-xl" />
          <Skeleton className="h-18 w-full rounded-xl" />
          <Skeleton className="h-18 w-full rounded-xl" />
          <Skeleton className="h-18 w-full rounded-xl" />
        </div>
      ) : isError ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl bg-slate-50 px-4 py-10 text-center">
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
      ) : data && data.length > 0 ? (
        <ul className="flex flex-col gap-2.5">
          {data.map((request) => (
            <li key={request.id}>
              <ActiveRequestRow request={request} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex flex-col items-center justify-center gap-2 rounded-xl bg-slate-50 px-4 py-10 text-center">
          <Bell aria-hidden className="size-8 text-slate-400" />
          <p className="text-sm font-medium text-slate-700">
            {messages.dashboard.activeRequestsEmpty}
          </p>
          <p className="text-xs text-slate-500">
            {messages.dashboard.activeRequestsEmptyHint}
          </p>
        </div>
      )}
    </section>
  );
}

function RequestsSkeleton() {
  return (
    <section className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 py-6">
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
