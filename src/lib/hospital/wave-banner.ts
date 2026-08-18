import type { Urgency } from "@/lib/supabase/staff-requests";

const WAVE_RADIUS = [5, 15, null] as const; // km; null = national

const WAVE_DELAY_MS: Record<Urgency, [number, number, number]> = {
  critical: [0, 15 * 60_000, 30 * 60_000],
  urgent: [0, 30 * 60_000, 60 * 60_000],
  routine: [0, 60 * 60_000, 2 * 60 * 60_000],
};

export interface WaveBannerModel {
  currentWave: number;
  currentLabel: string;
  nextLabel: string | null;
  nextInMinutes: number | null;
}

export function buildWaveBanner(input: {
  urgency: Urgency;
  currentWave: number;
  wave1SentAt: string | null;
  wave2SentAt: string | null;
  wave3SentAt: string | null;
  now?: Date;
}): WaveBannerModel {
  const now = input.now ?? new Date();
  const wave = Math.min(3, Math.max(1, input.currentWave));
  const radius = WAVE_RADIUS[wave - 1];
  const currentLabel =
    radius == null ? `Wave ${wave} sent (national)` : `Wave ${wave} sent (${radius} km)`;

  if (wave >= 3) {
    return {
      currentWave: wave,
      currentLabel,
      nextLabel: null,
      nextInMinutes: null,
    };
  }

  const anchorIso =
    wave === 1 ? input.wave1SentAt : wave === 2 ? input.wave2SentAt : input.wave3SentAt;
  const delays = WAVE_DELAY_MS[input.urgency];
  const nextDelay = delays[wave]; // delay from request start for next wave
  const startIso = input.wave1SentAt ?? anchorIso;

  let nextInMinutes: number | null = null;
  if (startIso) {
    const due = new Date(startIso).getTime() + nextDelay;
    nextInMinutes = Math.max(0, Math.ceil((due - now.getTime()) / 60_000));
  }

  const nextRadius = WAVE_RADIUS[wave];
  const nextLabel =
    nextRadius == null
      ? `Wave ${wave + 1} (national)`
      : `Wave ${wave + 1} (${nextRadius} km)`;

  return {
    currentWave: wave,
    currentLabel,
    nextLabel,
    nextInMinutes,
  };
}
