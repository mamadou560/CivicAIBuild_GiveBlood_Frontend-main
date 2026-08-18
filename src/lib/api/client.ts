import createClient, { type Middleware } from "openapi-fetch";

import type { paths } from "@/lib/api/types";
import { getAdminToken, setAdminToken } from "@/lib/api/admin-token-store";
import { toApiError } from "@/lib/api/errors";
import { getToken, setToken } from "@/lib/api/token-store";

const BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000/api/v1";

/** True for admin REST paths under the API base (not the Next.js /admin UI). */
export function isAdminApiPath(pathname: string): boolean {
  const withoutBase = pathname.replace(/^\/api\/v1(?=\/|$)/, "");
  return (
    withoutBase.startsWith("/admin") || withoutBase.startsWith("/auth/admin")
  );
}

function isAdminLoginPath(pathname: string): boolean {
  const withoutBase = pathname.replace(/^\/api\/v1(?=\/|$)/, "");
  return withoutBase === "/auth/admin/login";
}

const authMiddleware: Middleware = {
  async onRequest({ request }) {
    const { pathname } = new URL(request.url);
    const token = isAdminApiPath(pathname) ? getAdminToken() : getToken();
    if (token) request.headers.set("Authorization", `Bearer ${token}`);
    request.headers.set("Accept", "application/json");
    return request;
  },
  async onResponse({ request, response }) {
    if (response.ok) return response;

    let body: unknown = null;
    try {
      body = await response.clone().json();
    } catch {
      /* non-JSON body */
    }

    if (response.status === 401) {
      const { pathname: requestPath } = new URL(request.url);
      const adminApi = isAdminApiPath(requestPath);

      if (typeof window !== "undefined") {
        const pagePath = window.location.pathname;
        const current = pagePath + window.location.search;

        if (adminApi) {
          if (!isAdminLoginPath(requestPath)) {
            setAdminToken(null);
          }
          if (
            !pagePath.startsWith("/admin/login") &&
            !isAdminLoginPath(requestPath)
          ) {
            const next = `/admin/login?redirect=${encodeURIComponent(current)}`;
            window.location.replace(next);
          }
        } else {
          setToken(null);
          if (!pagePath.startsWith("/login")) {
            const next = `/login?redirect=${encodeURIComponent(current)}`;
            window.location.replace(next);
          }
        }
      } else if (adminApi) {
        if (!isAdminLoginPath(requestPath)) setAdminToken(null);
      } else {
        setToken(null);
      }
    }

    throw toApiError(response.status, body);
  },
};

export const api = createClient<paths>({ baseUrl: BASE_URL });
api.use(authMiddleware);

/**
 * Unwraps the `{ data: { data: T } }` envelope used by the GiveBlood API
 * (success responses always wrap the payload under `data`). The outer
 * `data` is openapi-fetch's own property, the inner is the API envelope.
 */
export async function envelope<TEnv extends { data?: unknown } | undefined>(
  promise: Promise<{ data?: TEnv; error?: unknown }>,
): Promise<TEnv extends { data?: infer T } ? T : never> {
  const { data } = await promise;
  return (data?.data ?? undefined) as TEnv extends { data?: infer T } ? T : never;
}

export type { paths } from "@/lib/api/types";
