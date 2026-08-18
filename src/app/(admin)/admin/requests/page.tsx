"use client";

import { Suspense } from "react";

import { AdminRequestsPanel } from "@/components/admin/admin-requests-panel";
import { Skeleton } from "@/components/ui/skeleton";

export default function AdminRequestsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-10 w-56" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      }
    >
      <AdminRequestsPanel />
    </Suspense>
  );
}
