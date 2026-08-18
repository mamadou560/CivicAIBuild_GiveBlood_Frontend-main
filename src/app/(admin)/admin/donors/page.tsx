"use client";

import { Suspense } from "react";

import { AdminDonorsPanel } from "@/components/admin/admin-donors-panel";
import { Skeleton } from "@/components/ui/skeleton";

export default function AdminDonorsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-10 w-48" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      }
    >
      <AdminDonorsPanel />
    </Suspense>
  );
}
