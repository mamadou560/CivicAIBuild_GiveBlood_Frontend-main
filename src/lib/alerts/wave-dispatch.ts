import type { BloodType, BloodTypeWithAny } from "@/lib/constants/blood-types";
import { BLOOD_TYPES } from "@/lib/constants/blood-types";
import { findCity } from "@/lib/constants/cities";
import {
  WAVE_RADIUS_KM,
  rankDonorsForRequest,
  waveDelayMs,
  type RankableDonor,
} from "@/lib/blood/donor-ranking";
import { haversineKm } from "@/lib/geo/haversine";
import { sendEmergencyAlerts } from "@/lib/alerts/send-alert";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/database.types";

type ServiceClient = ReturnType<typeof createAdminClient>;
type AlertWaveRow = Database["public"]["Tables"]["alert_waves"]["Row"];

type DonorCandidateRow = {
  id: number;
  auth_user_id: string | null;
  email: string | null;
  phone: string;
  is_verified: boolean;
  is_available: boolean;
  is_active: boolean;
  next_eligible_date: string | null;
  total_donations: number;
  latitude: number | null;
  longitude: number | null;
  city: string;
  blood_types: { code: string } | { code: string }[] | null;
};

export interface DispatchedWaveResult {
  requestId: number;
  waveNumber: 1 | 2 | 3;
  donorsAlerted: number;
  skipped?: string;
  /** Donors matched after this wave went out (late registrants etc.). */
  lateMatch?: boolean;
}

function nestedCode(
  rel: { code: string } | { code: string }[] | null,
): string | undefined {
  if (!rel) return undefined;
  return Array.isArray(rel) ? rel[0]?.code : rel.code;
}

async function resolveDonorEmail(
  supabase: ServiceClient,
  donor: { email: string | null; authUserId: string | null },
): Promise<string | null> {
  const stored = donor.email?.trim().toLowerCase();
  if (stored) return stored;
  if (!donor.authUserId) return null;
  const { data, error } = await supabase.auth.admin.getUserById(donor.authUserId);
  if (error) return null;
  return data.user.email?.trim().toLowerCase() ?? null;
}

function resolveCoords(row: DonorCandidateRow): {
  lat: number;
  lon: number;
} | null {
  if (row.latitude != null && row.longitude != null) {
    return { lat: Number(row.latitude), lon: Number(row.longitude) };
  }
  const city = findCity(row.city);
  if (city) return { lat: city.latitude, lon: city.longitude };
  return null;
}

function storedRadius(waveNumber: 1 | 2 | 3): number {
  const radius = WAVE_RADIUS_KM[waveNumber];
  return Number.isFinite(radius) ? radius : 9999;
}

async function loadCandidates(
  supabase: ServiceClient,
  requestId: number,
): Promise<
  Array<
    RankableDonor & {
      authUserId: string | null;
      email: string | null;
      phone: string;
      city: string;
    }
  >
> {
  const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();

  const [donorsRes, alreadyRes, declinedRes] = await Promise.all([
    supabase
      .from("donors")
      .select(
        `
        id, auth_user_id, email, phone, is_verified, is_available, is_active,
        next_eligible_date, total_donations, latitude, longitude, city,
        blood_types ( code )
      `,
      )
      .eq("is_active", true),
    supabase
      .from("donor_responses")
      .select("donor_id")
      .eq("blood_request_id", requestId),
    supabase
      .from("donor_responses")
      .select("donor_id")
      .eq("status", "declined")
      .gt("responded_at", twoHoursAgo),
  ]);

  if (donorsRes.error) throw new Error(donorsRes.error.message);
  if (alreadyRes.error) throw new Error(alreadyRes.error.message);
  if (declinedRes.error) throw new Error(declinedRes.error.message);

  const skip = new Set<number>([
    ...(alreadyRes.data ?? []).map((row) => row.donor_id),
    ...(declinedRes.data ?? []).map((row) => row.donor_id),
  ]);

  const out: Array<
    RankableDonor & {
      authUserId: string | null;
      email: string | null;
      phone: string;
      city: string;
    }
  > = [];

  for (const raw of (donorsRes.data ?? []) as DonorCandidateRow[]) {
    if (skip.has(raw.id)) continue;
    const code = nestedCode(raw.blood_types);
    if (
      !code ||
      (code !== "unknown" &&
        code !== "any" &&
        !BLOOD_TYPES.includes(code as BloodType))
    ) {
      continue;
    }
    const coords = resolveCoords(raw);
    out.push({
      id: raw.id,
      authUserId: raw.auth_user_id,
      email: raw.email,
      phone: raw.phone,
      city: raw.city,
      blood_type: code as BloodType | "unknown",
      is_available: raw.is_available,
      is_active: raw.is_active,
      is_verified: raw.is_verified,
      next_eligible_date: raw.next_eligible_date,
      total_donations: raw.total_donations,
      latitude: coords?.lat ?? null,
      longitude: coords?.lon ?? null,
    });
  }

  return out;
}

async function loadRequestContext(
  supabase: ServiceClient,
  requestId: number,
) {
  const { data, error } = await supabase
    .from("blood_requests")
    .select(
      `
      id, hospital_id, urgency, status, created_at,
      wave_1_sent_at, wave_2_sent_at, wave_3_sent_at,
      blood_types ( code ),
      hospitals ( name, city, latitude, longitude )
    `,
    )
    .eq("id", requestId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return null;

  const hospitalRel = data.hospitals as
    | { name: string; city: string; latitude: number; longitude: number }
    | { name: string; city: string; latitude: number; longitude: number }[]
    | null;
  const hospital = Array.isArray(hospitalRel) ? hospitalRel[0] : hospitalRel;
  const bloodCode = nestedCode(
    data.blood_types as { code: string } | { code: string }[] | null,
  );

  if (!hospital || !bloodCode) return null;

  return {
    id: data.id as number,
    hospitalId: data.hospital_id as number,
    urgency: data.urgency as "critical" | "urgent" | "routine",
    status: data.status as string,
    createdAt: data.created_at as string,
    wave1SentAt: data.wave_1_sent_at as string | null,
    wave2SentAt: data.wave_2_sent_at as string | null,
    wave3SentAt: data.wave_3_sent_at as string | null,
    bloodType: bloodCode as BloodTypeWithAny,
    hospitalName: hospital.name,
    city: hospital.city,
    latitude: Number(hospital.latitude),
    longitude: Number(hospital.longitude),
  };
}

async function upsertWaveRow(
  supabase: ServiceClient,
  options: {
    requestId: number;
    waveNumber: 1 | 2 | 3;
    status: "pending" | "dispatched";
    scheduledAt: string;
    dispatchedAt: string | null;
    donorsAlerted: number;
  },
) {
  const radius = storedRadius(options.waveNumber);
  const { data: existing, error: findError } = await supabase
    .from("alert_waves")
    .select("id")
    .eq("blood_request_id", options.requestId)
    .eq("wave_number", options.waveNumber)
    .maybeSingle();
  if (findError) throw new Error(findError.message);

  if (existing) {
    const { error } = await supabase
      .from("alert_waves")
      .update({
        radius_km: radius,
        status: options.status,
        dispatched_at: options.dispatchedAt,
        donors_alerted: options.donorsAlerted,
      })
      .eq("id", existing.id);
    if (error) throw new Error(error.message);
    return;
  }

  const { error } = await supabase.from("alert_waves").insert({
    blood_request_id: options.requestId,
    wave_number: options.waveNumber,
    radius_km: radius,
    donors_alerted: options.donorsAlerted,
    status: options.status,
    scheduled_at: options.scheduledAt,
    dispatched_at: options.dispatchedAt,
  });
  if (error) throw new Error(error.message);
}

export async function enqueueLaterWaves(requestId: number): Promise<void> {
  const supabase = createAdminClient();
  const ctx = await loadRequestContext(supabase, requestId);
  if (!ctx) throw new Error("Blood Request not found");
  if (ctx.status !== "open" && ctx.status !== "partially_fulfilled") return;

  const created = new Date(ctx.createdAt).getTime();
  for (const waveNumber of [2, 3] as const) {
    const { data: existing } = await supabase
      .from("alert_waves")
      .select("id, status")
      .eq("blood_request_id", requestId)
      .eq("wave_number", waveNumber)
      .maybeSingle();
    if (existing) continue;

    await upsertWaveRow(supabase, {
      requestId,
      waveNumber,
      status: "pending",
      scheduledAt: new Date(created + waveDelayMs(ctx.urgency, waveNumber)).toISOString(),
      dispatchedAt: null,
      donorsAlerted: 0,
    });
  }
}

export async function dispatchAlertWave(
  requestId: number,
  waveNumber: 1 | 2 | 3,
): Promise<DispatchedWaveResult> {
  const supabase = createAdminClient();
  const ctx = await loadRequestContext(supabase, requestId);
  if (!ctx) {
    return { requestId, waveNumber, donorsAlerted: 0, skipped: "not_found" };
  }
  if (ctx.status !== "open" && ctx.status !== "partially_fulfilled") {
    return { requestId, waveNumber, donorsAlerted: 0, skipped: "inactive" };
  }

  const alreadySent =
    (waveNumber === 1 && ctx.wave1SentAt) ||
    (waveNumber === 2 && ctx.wave2SentAt) ||
    (waveNumber === 3 && ctx.wave3SentAt);
  if (alreadySent) {
    return { requestId, waveNumber, donorsAlerted: 0, skipped: "already_dispatched" };
  }

  const candidates = await loadCandidates(supabase, requestId);
  const ranked = rankDonorsForRequest(
    candidates,
    ctx.bloodType,
    ctx.latitude,
    ctx.longitude,
    WAVE_RADIUS_KM[waveNumber],
    haversineKm,
  );

  if (ranked.length > 0) {
    const rows = ranked.map((donor) => ({
      blood_request_id: requestId,
      donor_id: donor.id,
      status: "no_response" as const,
    }));
    const { error: insertError } = await supabase
      .from("donor_responses")
      .upsert(rows as never, {
        onConflict: "blood_request_id,donor_id",
        ignoreDuplicates: true,
      });
    if (insertError) throw new Error(insertError.message);
  }

  const now = new Date().toISOString();
  await upsertWaveRow(supabase, {
    requestId,
    waveNumber,
    status: "dispatched",
    scheduledAt: now,
    dispatchedAt: now,
    donorsAlerted: ranked.length,
  });

  const wavePatch = {
    current_wave: waveNumber,
    ...(waveNumber === 1 ? { wave_1_sent_at: now } : {}),
    ...(waveNumber === 2 ? { wave_2_sent_at: now } : {}),
    ...(waveNumber === 3 ? { wave_3_sent_at: now } : {}),
  };
  const { error: updateError } = await supabase
    .from("blood_requests")
    .update(wavePatch)
    .eq("id", requestId);
  if (updateError) throw new Error(updateError.message);

  const byId = new Map(candidates.map((row) => [row.id, row]));
  for (const donor of ranked) {
    const full = byId.get(donor.id);
    if (!full) continue;
    try {
      await sendEmergencyAlerts({
        donorId: donor.id,
        requestId,
        email: await resolveDonorEmail(supabase, full),
        phone: full.phone,
        bloodType: ctx.bloodType,
        hospitalName: ctx.hospitalName,
        city: ctx.city,
        urgency: ctx.urgency,
      });
    } catch {
      // One donor's email/log failure must not block the rest of the wave.
    }
  }

  return { requestId, waveNumber, donorsAlerted: ranked.length };
}

export async function scheduleAlertWaves(
  requestId: number,
): Promise<DispatchedWaveResult> {
  const wave1 = await dispatchAlertWave(requestId, 1);
  await enqueueLaterWaves(requestId);
  return wave1;
}

/**
 * Alert donors who became matchable after a request's waves went out: new
 * registrants, donors who added a blood group, or switched availability back
 * on. Uses the same filters as the waves, within the radius already reached.
 * Only donors whose response row this call inserts are emailed, so
 * overlapping runs (cron + dashboard heartbeat) never double-send.
 */
async function alertLateDonors(
  supabase: ServiceClient,
): Promise<DispatchedWaveResult[]> {
  const { data: open, error } = await supabase
    .from("blood_requests")
    .select("id, current_wave")
    .in("status", ["open", "partially_fulfilled"])
    .gt("expires_at", new Date().toISOString())
    .gte("current_wave", 1);
  if (error) throw new Error(error.message);

  const results: DispatchedWaveResult[] = [];
  for (const row of open ?? []) {
    const waveNumber = Math.min(Math.max(row.current_wave, 1), 3) as 1 | 2 | 3;
    try {
      const ctx = await loadRequestContext(supabase, row.id);
      if (!ctx) continue;

      const candidates = await loadCandidates(supabase, row.id);
      const ranked = rankDonorsForRequest(
        candidates,
        ctx.bloodType,
        ctx.latitude,
        ctx.longitude,
        WAVE_RADIUS_KM[waveNumber],
        haversineKm,
      );
      if (ranked.length === 0) continue;

      const { data: inserted, error: insertError } = await supabase
        .from("donor_responses")
        .upsert(
          ranked.map((donor) => ({
            blood_request_id: row.id,
            donor_id: donor.id,
            status: "no_response" as const,
          })) as never,
          { onConflict: "blood_request_id,donor_id", ignoreDuplicates: true },
        )
        .select("donor_id");
      if (insertError) throw new Error(insertError.message);

      const newIds = new Set(
        ((inserted ?? []) as Array<{ donor_id: number }>).map((r) => r.donor_id),
      );
      if (newIds.size === 0) continue;

      const byId = new Map(candidates.map((c) => [c.id, c]));
      for (const donorId of newIds) {
        const full = byId.get(donorId);
        if (!full) continue;
        try {
          await sendEmergencyAlerts({
            donorId,
            requestId: row.id,
            email: await resolveDonorEmail(supabase, full),
            phone: full.phone,
            bloodType: ctx.bloodType,
            hospitalName: ctx.hospitalName,
            city: ctx.city,
            urgency: ctx.urgency,
          });
        } catch {
          // One donor's email/log failure must not block the rest.
        }
      }

      results.push({
        requestId: row.id,
        waveNumber,
        donorsAlerted: newIds.size,
        lateMatch: true,
      });
    } catch (err) {
      results.push({
        requestId: row.id,
        waveNumber,
        donorsAlerted: 0,
        lateMatch: true,
        skipped: err instanceof Error ? err.message : "late_match_failed",
      });
    }
  }
  return results;
}

export async function processDueAlertWaves(): Promise<DispatchedWaveResult[]> {
  const supabase = createAdminClient();
  await supabase.rpc("cancel_stale_alert_waves");
  const { data, error } = await supabase.rpc("claim_due_alert_waves", {
    p_limit: 20,
  });
  if (error) throw new Error(error.message);

  const claimed = (data ?? []) as AlertWaveRow[];
  const results: DispatchedWaveResult[] = [];

  for (const wave of claimed) {
    const waveNumber = wave.wave_number as 1 | 2 | 3;
    if (waveNumber !== 1 && waveNumber !== 2 && waveNumber !== 3) continue;
    try {
      results.push(await dispatchAlertWave(wave.blood_request_id, waveNumber));
    } catch (err) {
      results.push({
        requestId: wave.blood_request_id,
        waveNumber,
        donorsAlerted: 0,
        skipped: err instanceof Error ? err.message : "dispatch_failed",
      });
    }
  }

  try {
    results.push(...(await alertLateDonors(supabase)));
  } catch (err) {
    results.push({
      requestId: 0,
      waveNumber: 1,
      donorsAlerted: 0,
      lateMatch: true,
      skipped: err instanceof Error ? err.message : "late_match_failed",
    });
  }

  return results;
}
