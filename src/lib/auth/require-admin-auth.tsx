"use client";

import { Suspense, useEffect, useSyncExternalStore } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { useAdminAuth } from "@/lib/auth/admin-auth-context";

function useHasHydrated() {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}

/**
 * Client-side guard for admin routes.
 * Redirects to /admin/login with return URL when unauthenticated.
 */
export function RequireAdminAuth({
  children,
  fallback,
}: {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}) {
  return (
    <Suspense fallback={fallback ?? null}>
      <RequireAdminAuthInner fallback={fallback}>
        {children}
      </RequireAdminAuthInner>
    </Suspense>
  );
}

function RequireAdminAuthInner({
  children,
  fallback,
}: {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}) {
  const { status } = useAdminAuth();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const hydrated = useHasHydrated();

  useEffect(() => {
    if (!hydrated) return;
    if (status !== "unauthenticated") return;
    const query = searchParams.toString();
    const returnTo = query ? `${pathname}?${query}` : pathname;
    router.replace(`/admin/login?redirect=${encodeURIComponent(returnTo)}`);
  }, [hydrated, status, router, pathname, searchParams]);

  if (!hydrated) return <>{fallback ?? null}</>;
  if (status === "authenticated") return <>{children}</>;
  return <>{fallback ?? null}</>;
}
