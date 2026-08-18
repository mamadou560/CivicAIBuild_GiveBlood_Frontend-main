import { type NextRequest } from "next/server";

import { updateSession } from "@/lib/supabase/middleware";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // Only refresh Supabase cookies on authenticated surfaces.
  // Skipping public pages + PWA assets avoids hundreds of ms of proxy
  // latency on every icon/manifest hit (and keeps landing/login snappy).
  matcher: [
    "/dashboard/:path*",
    "/profile/:path*",
    "/requests",
    "/requests/:path*",
    "/hospital/dashboard/:path*",
    "/hospital/requests/:path*",
    "/hospital/inventory/:path*",
    "/hospital/donors/:path*",
    "/hospital/schedule/:path*",
    "/hospital/settings/:path*",
  ],
};
