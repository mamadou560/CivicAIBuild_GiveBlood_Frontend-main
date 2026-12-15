import { type NextRequest } from "next/server";

import { enforcePortalAccess } from "@/lib/supabase/portal-guard";
import { updateSession } from "@/lib/supabase/middleware";

export async function proxy(request: NextRequest) {
  const denied = await enforcePortalAccess(request);
  if (denied) return denied;
  return updateSession(request);
}

export const config = {
  // Portal pages only. Public pages and PWA assets stay outside this matcher.
  matcher: [
    "/dashboard",
    "/dashboard/:path*",
    "/profile",
    "/profile/:path*",
    "/requests",
    "/requests/:path*",
    "/hospital",
    "/hospital/:path*",
    "/admin",
    "/admin/:path*",
  ],
};
