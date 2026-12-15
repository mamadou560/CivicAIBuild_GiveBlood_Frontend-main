import { createBrowserClient } from "@supabase/ssr";

import type { Database } from "@/lib/supabase/database.types";

type AdminPortalClient = ReturnType<typeof createBrowserClient<Database>>;

/**
 * Module-level singleton so admin pages don't create a new GoTrue client
 * on every query. `isSingleton: false` avoids colliding with the donor
 * and staff createBrowserClient() globals; we own reuse via this cache.
 */
let adminPortalClient: AdminPortalClient | null = null;

/** Browser client for platform admins — separate cookie jar from donor/staff. */
export function createAdminPortalClient(): AdminPortalClient {
  if (adminPortalClient) return adminPortalClient;

  adminPortalClient = createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      isSingleton: false,
      cookieOptions: { name: "sb-giveblood-admin" },
    },
  );

  return adminPortalClient;
}
