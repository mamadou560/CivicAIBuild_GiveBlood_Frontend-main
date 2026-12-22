import { NextResponse } from "next/server";

import { processDueAlertWaves } from "@/lib/alerts/wave-dispatch";
import { createAdminPortalServerClient } from "@/lib/supabase/admin-server";
import { createClient } from "@/lib/supabase/server";
import { createStaffServerClient } from "@/lib/supabase/staff-server";

/**
 * Sends alert waves that are due (wave 2/3 after their delay).
 *
 * The scheduled job (/api/jobs/alert-waves) relies on GitHub Actions, whose
 * frequent schedules are throttled and can run hours late. Open dashboards
 * call this as a heartbeat so waves still go out on time. It is idempotent:
 * claim_due_alert_waves only hands out each due wave once.
 */
const MIN_INTERVAL_MS = 30_000;
let lastRunAt = 0;
let running: Promise<number> | null = null;

async function isSignedIn(): Promise<boolean> {
  const clients = [createClient, createStaffServerClient, createAdminPortalServerClient];
  for (const make of clients) {
    try {
      const sb = await make();
      const { data } = await sb.auth.getUser();
      if (data.user) return true;
    } catch {
      // Try the next portal's session cookie.
    }
  }
  return false;
}

export async function POST() {
  if (!(await isSignedIn())) {
    return NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "Sign in first." } },
      { status: 401 },
    );
  }

  const now = Date.now();
  if (!running && now - lastRunAt < MIN_INTERVAL_MS) {
    return NextResponse.json({ data: { processed: 0, throttled: true } });
  }

  try {
    if (!running) {
      lastRunAt = now;
      running = processDueAlertWaves()
        // A failed late-match sweep alerted nobody: don't make dashboards refetch.
        .then((results) => results.filter((r) => !(r.lateMatch && r.skipped)).length)
        .finally(() => {
          running = null;
        });
    }
    const processed = await running;
    return NextResponse.json({ data: { processed, throttled: false } });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Wave job failed";
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message } },
      { status: 500 },
    );
  }
}
