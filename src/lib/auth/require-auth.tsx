"use client";

import { Suspense, useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";

import { useAuth } from "@/lib/auth/auth-context";

/**
 * Client-side guard for donor-only routes.
 * Renders children once authenticated; redirects to /login with a redirect
 * URL so deep links resume after sign-in. Wraps the guard body in a Suspense
 * boundary so Next can static-render the surrounding shell without bailing
 * on `useSearchParams`.
 */
export function RequireAuth({
  children,
  fallback,
}: {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}) {
  return (
    <Suspense fallback={fallback ?? null}>
      <RequireAuthInner fallback={fallback}>{children}</RequireAuthInner>
    </Suspense>
  );
}

function RequireAuthInner({
  children,
  fallback,
}: {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}) {
  const { status, emailConfirmed } = useAuth();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (status === "authenticated" && !emailConfirmed) {
      window.location.replace("/verify-email");
      return;
    }
    if (status !== "unauthenticated") return;
    const query = searchParams.toString();
    const returnTo = query ? `${pathname}?${query}` : pathname;
    const href = `/login?redirect=${encodeURIComponent(returnTo)}`;
    // Prefer a hard navigation. Soft router.replace can throw
    // "Router action dispatched before initialization" during HMR/env reloads
    // and leave a blank white page.
    window.location.replace(href);
  }, [status, emailConfirmed, pathname, searchParams]);

  if (status === "authenticated" && emailConfirmed) return <>{children}</>;
  return <>{fallback ?? null}</>;
}
