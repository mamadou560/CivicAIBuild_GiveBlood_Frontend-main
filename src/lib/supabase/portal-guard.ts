import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const STAFF_COOKIE = "sb-giveblood-staff";
const ADMIN_COOKIE = "sb-giveblood-admin";
const AUTH_CHECK_MS = 4000;

type CookieToSet = {
  name: string;
  value: string;
  options?: Parameters<NextResponse["cookies"]["set"]>[2];
};

type Portal = "donor" | "hospital" | "admin";

function portalFor(pathname: string): Portal | null {
  if (pathname === "/hospital/login" || pathname.startsWith("/hospital/login/")) {
    return null;
  }
  if (pathname === "/admin/login" || pathname.startsWith("/admin/login/")) {
    return null;
  }
  if (pathname === "/hospital" || pathname.startsWith("/hospital/")) return "hospital";
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return "admin";
  if (
    pathname === "/dashboard" ||
    pathname.startsWith("/dashboard/") ||
    pathname === "/profile" ||
    pathname.startsWith("/profile/") ||
    pathname === "/requests" ||
    pathname.startsWith("/requests/")
  ) {
    return "donor";
  }
  return null;
}

function returnPath(request: NextRequest): string {
  const path = `${request.nextUrl.pathname}${request.nextUrl.search}`;
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("://")) {
    return "/";
  }
  return path;
}

function loginPath(portal: Portal, request: NextRequest): string {
  const next = encodeURIComponent(returnPath(request));
  if (portal === "hospital") return `/hospital/login?redirect=${next}`;
  if (portal === "admin") return `/admin/login?redirect=${next}`;
  return `/login?redirect=${next}`;
}

function applyCookies(response: NextResponse, cookiesToSet: CookieToSet[]) {
  for (const cookie of cookiesToSet) {
    response.cookies.set(cookie.name, cookie.value, cookie.options);
  }
  return response;
}

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("SUPABASE_AUTH_TIMEOUT")), ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function hasPortalCookie(request: NextRequest, portal: Portal): boolean {
  return request.cookies.getAll().some((cookie) => {
    if (portal === "hospital") {
      return cookie.name === STAFF_COOKIE || cookie.name.startsWith(`${STAFF_COOKIE}.`);
    }
    if (portal === "admin") {
      return cookie.name === ADMIN_COOKIE || cookie.name.startsWith(`${ADMIN_COOKIE}.`);
    }
    if (cookie.name.includes("giveblood-staff") || cookie.name.includes("giveblood-admin")) {
      return false;
    }
    if (cookie.name.includes("code-verifier")) return false;
    return cookie.name.includes("-auth-token");
  });
}

function redirectToLogin(request: NextRequest, portal: Portal, cookies: CookieToSet[] = []) {
  return applyCookies(
    NextResponse.redirect(new URL(loginPath(portal, request), request.url)),
    cookies,
  );
}

/**
 * Redirect before the portal page renders when that portal's own cookie
 * is missing or does not match an allowed account.
 * Returns null when the request may continue.
 * Another portal's cookie is ignored. A failed or timed-out check redirects
 * to that portal's login instead of rendering the page.
 */
export async function enforcePortalAccess(
  request: NextRequest,
): Promise<NextResponse | null> {
  const portal = portalFor(request.nextUrl.pathname);
  if (!portal) return null;

  if (!hasPortalCookie(request, portal)) {
    return redirectToLogin(request, portal);
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return redirectToLogin(request, portal);

  const cookieName =
    portal === "hospital" ? STAFF_COOKIE : portal === "admin" ? ADMIN_COOKIE : undefined;

  const pendingCookies: CookieToSet[] = [];
  const supabase = createServerClient(url, anonKey, {
    ...(cookieName ? { cookieOptions: { name: cookieName } } : {}),
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        pendingCookies.splice(0, pendingCookies.length, ...cookiesToSet);
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
      },
    },
  });

  let user: { id: string; email_confirmed_at?: string | null } | null = null;
  try {
    const { data, error } = await withTimeout(supabase.auth.getUser(), AUTH_CHECK_MS);
    if (error || !data.user) {
      return redirectToLogin(request, portal, pendingCookies);
    }
    user = data.user;
  } catch {
    return redirectToLogin(request, portal, pendingCookies);
  }

  if (portal === "donor") {
    if (!user.email_confirmed_at) {
      return applyCookies(
        NextResponse.redirect(new URL("/verify-email", request.url)),
        pendingCookies,
      );
    }
    return null;
  }

  const table = portal === "hospital" ? "hospital_staff" : "admins";
  try {
    const roleQuery = supabase
      .from(table)
      .select("id")
      .eq("auth_user_id", user.id)
      .eq("is_active", true)
      .maybeSingle();
    const { data, error } = await withTimeout(Promise.resolve(roleQuery), AUTH_CHECK_MS);
    if (error || !data) {
      return redirectToLogin(request, portal, pendingCookies);
    }
  } catch {
    return redirectToLogin(request, portal, pendingCookies);
  }

  return null;
}
