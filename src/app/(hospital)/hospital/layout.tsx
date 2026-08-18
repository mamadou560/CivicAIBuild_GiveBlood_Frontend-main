"use client";

import { usePathname } from "next/navigation";

import { HospitalShell } from "@/components/hospital/hospital-shell";
import { StaffAuthProvider } from "@/lib/auth/staff-auth-context";
import { RequireStaffAuth } from "@/lib/auth/require-staff-auth";
import { Skeleton } from "@/components/ui/skeleton";

export default function HospitalGroupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <StaffAuthProvider>
      <HospitalLayoutBody>{children}</HospitalLayoutBody>
    </StaffAuthProvider>
  );
}

function HospitalLayoutBody({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isLogin = pathname === "/hospital/login";

  if (isLogin) {
    return <>{children}</>;
  }

  return (
    <RequireStaffAuth fallback={<HospitalShellSkeleton />}>
      <HospitalShell>{children}</HospitalShell>
    </RequireStaffAuth>
  );
}

function HospitalShellSkeleton() {
  return (
    <div className="flex min-h-full flex-col gap-4 bg-slate-50 p-6">
      <Skeleton className="h-12 w-full max-w-7xl" />
      <Skeleton className="h-64 w-full max-w-7xl" />
    </div>
  );
}
