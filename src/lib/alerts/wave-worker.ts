import { processDueAlertWaves } from "@/lib/alerts/wave-dispatch";

const TICK_MS = 30_000;

const globalForWaves = globalThis as unknown as {
  givebloodAlertWaveTimer?: ReturnType<typeof setInterval>;
};

/** In-process poller so Wave 2/3 fire while Next is running (tab-independent). */
export function startAlertWaveWorker(): void {
  if (process.env.NEXT_RUNTIME && process.env.NEXT_RUNTIME !== "nodejs") {
    return;
  }
  if (globalForWaves.givebloodAlertWaveTimer) return;
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return;
  }

  const tick = () => {
    void processDueAlertWaves().catch(() => undefined);
  };

  tick();
  globalForWaves.givebloodAlertWaveTimer = setInterval(tick, TICK_MS);
  globalForWaves.givebloodAlertWaveTimer.unref?.();
}
