"use client";

import { usePathname } from "next/navigation";

import { AdminShell } from "@/components/admin/admin-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { AdminAuthProvider } from "@/lib/auth/admin-auth-context";
import { RequireAdminAuth } from "@/lib/auth/require-admin-auth";

export default function AdminGroupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AdminAuthProvider>
      <AdminLayoutBody>{children}</AdminLayoutBody>
    </AdminAuthProvider>
  );
}

function AdminLayoutBody({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isLogin = pathname === "/admin/login";

  if (isLogin) {
    return <>{children}</>;
  }

  return (
    <RequireAdminAuth fallback={<AdminShellSkeleton />}>
      <AdminShell>{children}</AdminShell>
    </RequireAdminAuth>
  );
}

function AdminShellSkeleton() {
  return (
    <div className="flex min-h-full flex-col gap-4 bg-slate-50 p-6">
      <Skeleton className="h-12 w-full max-w-6xl" />
      <Skeleton className="h-64 w-full max-w-6xl" />
    </div>
  );
}
