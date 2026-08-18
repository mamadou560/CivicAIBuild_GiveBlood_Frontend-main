import { createBrowserClient } from "@supabase/ssr";

import type { Database } from "@/lib/supabase/database.types";

type StaffClient = ReturnType<typeof createBrowserClient<Database>>;

/**
 * Module-level singleton so hospital pages don't create a new GoTrue client
 * on every query. `isSingleton: false` avoids colliding with the donor
 * createBrowserClient() global; we own reuse ourselves via this cache.
 */
let staffClient: StaffClient | null = null;

/** Browser client for hospital staff — separate cookie name from the donor session. */
export function createStaffClient(): StaffClient {
  if (staffClient) return staffClient;

  staffClient = createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      isSingleton: false,
      cookieOptions: { name: "sb-giveblood-staff" },
    },
  );

  return staffClient;
}
