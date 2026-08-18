"use client";

import { Suspense, useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { useStaffAuth } from "@/lib/auth/staff-auth-context";

/**
 * Client-side guard for hospital staff routes.
 * Redirects to /hospital/login with return URL when unauthenticated.
 */
export function RequireStaffAuth({
  children,
  fallback,
}: {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}) {
  return (
    <Suspense fallback={fallback ?? null}>
      <RequireStaffAuthInner fallback={fallback}>
        {children}
      </RequireStaffAuthInner>
    </Suspense>
  );
}

function RequireStaffAuthInner({
  children,
  fallback,
}: {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}) {
  const { status } = useStaffAuth();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (status !== "unauthenticated") return;
    const query = searchParams.toString();
    const returnTo = query ? `${pathname}?${query}` : pathname;
    router.replace(
      `/hospital/login?redirect=${encodeURIComponent(returnTo)}`,
    );
  }, [status, router, pathname, searchParams]);

  if (status === "authenticated") return <>{children}</>;
  return <>{fallback ?? null}</>;
}
