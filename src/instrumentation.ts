export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { startAlertWaveWorker } = await import("@/lib/alerts/wave-worker");
  startAlertWaveWorker();
}
