import { ApiError } from "@/lib/api/errors";
import {
  dayKey,
  dayKeys,
  median,
  percent,
  rangeStartIso,
  type RangeDays,
} from "@/lib/reports/date-range";
import { createStaffClient } from "@/lib/supabase/staff-client";

type Urgency = "critical" | "urgent" | "routine";
type RequestStatus =
  | "open"
  | "partially_fulfilled"
  | "fulfilled"
  | "expired"
  | "cancelled";

type CodeRel = { code: string } | { code: string }[] | null;
type NameRel = { name: string } | { name: string }[] | null;

function one<T>(rel: T | T[] | null | undefined): T | null {
  if (!rel) return null;
  return Array.isArray(rel) ? (rel[0] ?? null) : rel;
}

function codeOf(rel: CodeRel): string {
  return one(rel)?.code ?? "unknown";
}

function toApiError(error: { code?: string; message?: string }): ApiError {
  const forbidden = error.code === "42501";
  return new ApiError(forbidden ? 403 : 500, {
    code: forbidden ? "FORBIDDEN" : "SERVER_ERROR",
    message: error.message ?? "Request failed",
  });
}

/* ------------------------------------------------------------------------ */
/* Reports                                                                  */
/* ------------------------------------------------------------------------ */

export interface HospitalReport {
  days: RangeDays;
  requestsPosted: number;
  unitsRequested: number;
  unitsFulfilled: number;
  /** Fulfilled share of requests that have closed; null when none closed. */
  fulfilmentRate: number | null;
  donorsAlerted: number;
  donorsAccepted: number;
  /** Accepted share of donors alerted; null when nobody was alerted. */
  acceptanceRate: number | null;
  /** Median minutes from posting to the first accepted donor. */
  medianMinutesToAccept: number | null;
  donationsCollected: number;
  daily: { day: string; requests: number; donations: number }[];
  donationsByBloodType: { bloodType: string; count: number }[];
  outcomes: Record<RequestStatus, number>;
  urgencyMix: Record<Urgency, number>;
}

type ReportRequestRow = {
  id: number;
  created_at: string;
  status: RequestStatus;
  urgency: Urgency;
  units_needed: number;
  units_fulfilled: number;
  donor_responses: { status: string; responded_at: string | null }[] | null;
};

export async function fetchHospitalReport(
  hospitalId: number,
  days: RangeDays,
): Promise<HospitalReport> {
  const supabase = createStaffClient();
  const since = rangeStartIso(days);

  const [requestsRes, donationsRes] = await Promise.all([
    supabase
      .from("blood_requests")
      .select(
        "id, created_at, status, urgency, units_needed, units_fulfilled, donor_responses ( status, responded_at )",
      )
      .eq("hospital_id", hospitalId)
      .gte("created_at", since)
      .limit(2000),
    supabase
      .from("donations")
      .select("donated_at, blood_types ( code )")
      .eq("hospital_id", hospitalId)
      .gte("donated_at", since)
      .limit(5000),
  ]);
  if (requestsRes.error) throw toApiError(requestsRes.error);
  if (donationsRes.error) throw toApiError(donationsRes.error);

  const requests = (requestsRes.data ?? []) as unknown as ReportRequestRow[];
  const donations = (donationsRes.data ?? []) as unknown as {
    donated_at: string;
    blood_types: CodeRel;
  }[];

  const outcomes: Record<RequestStatus, number> = {
    open: 0,
    partially_fulfilled: 0,
    fulfilled: 0,
    expired: 0,
    cancelled: 0,
  };
  const urgencyMix: Record<Urgency, number> = { critical: 0, urgent: 0, routine: 0 };
  const daily = new Map(dayKeys(days).map((d) => [d, { requests: 0, donations: 0 }]));
  const minutesToAccept: number[] = [];
  let unitsRequested = 0;
  let unitsFulfilled = 0;
  let donorsAlerted = 0;
  let donorsAccepted = 0;

  for (const r of requests) {
    outcomes[r.status] += 1;
    urgencyMix[r.urgency] += 1;
    unitsRequested += r.units_needed;
    unitsFulfilled += r.units_fulfilled;
    const bucket = daily.get(dayKey(r.created_at));
    if (bucket) bucket.requests += 1;

    const responses = r.donor_responses ?? [];
    donorsAlerted += responses.length;
    const accepted = responses.filter((x) => x.status === "accepted");
    donorsAccepted += accepted.length;
    const firstAccept = accepted
      .map((x) => x.responded_at)
      .filter((t): t is string => Boolean(t))
      .sort()[0];
    if (firstAccept) {
      const minutes =
        (new Date(firstAccept).getTime() - new Date(r.created_at).getTime()) / 60_000;
      if (minutes >= 0) minutesToAccept.push(minutes);
    }
  }

  const byType = new Map<string, number>();
  for (const d of donations) {
    const bucket = daily.get(dayKey(d.donated_at));
    if (bucket) bucket.donations += 1;
    const code = codeOf(d.blood_types);
    byType.set(code, (byType.get(code) ?? 0) + 1);
  }

  const closed = outcomes.fulfilled + outcomes.expired + outcomes.cancelled;
  const med = median(minutesToAccept);

  return {
    days,
    requestsPosted: requests.length,
    unitsRequested,
    unitsFulfilled,
    fulfilmentRate: percent(outcomes.fulfilled, closed),
    donorsAlerted,
    donorsAccepted,
    acceptanceRate: percent(donorsAccepted, donorsAlerted),
    medianMinutesToAccept: med == null ? null : Math.round(med),
    donationsCollected: donations.length,
    daily: [...daily.entries()].map(([day, v]) => ({ day, ...v })),
    donationsByBloodType: [...byType.entries()]
      .map(([bloodType, count]) => ({ bloodType, count }))
      .sort((a, b) => b.count - a.count),
    outcomes,
    urgencyMix,
  };
}

/* ------------------------------------------------------------------------ */
/* Activity log                                                             */
/* ------------------------------------------------------------------------ */

export type ActivityKind =
  | "request_posted"
  | "request_fulfilled"
  | "request_cancelled"
  | "request_expired"
  | "wave_sent"
  | "donor_accepted"
  | "donor_declined"
  | "donor_arrived"
  | "donation_confirmed"
  | "stock_updated";

export interface ActivityEvent {
  id: string;
  kind: ActivityKind;
  at: string;
  requestId: number | null;
  bloodType: string | null;
  urgency: Urgency | null;
  units: number | null;
  actorName: string | null;
  donorName: string | null;
  waveNumber: number | null;
}

type ActivityRequestRow = {
  id: number;
  created_at: string;
  updated_at: string;
  expires_at: string;
  status: RequestStatus;
  urgency: Urgency;
  units_needed: number;
  blood_types: CodeRel;
  hospital_staff: NameRel;
};

type ActivityResponseRow = {
  id: number;
  status: "accepted" | "declined" | "no_response";
  responded_at: string | null;
  arrived_at: string | null;
  donated_at: string | null;
  donors: NameRel;
  blood_requests: { id: number; blood_types: CodeRel } | { id: number; blood_types: CodeRel }[] | null;
};

type ActivityWaveRow = {
  id: number;
  wave_number: number;
  donors_alerted: number;
  dispatched_at: string | null;
  blood_requests: { id: number; blood_types: CodeRel } | { id: number; blood_types: CodeRel }[] | null;
};

type ActivityInventoryRow = {
  id: number;
  units_available: number;
  updated_at: string;
  blood_types: CodeRel;
};

const EMPTY = {
  requestId: null,
  bloodType: null,
  urgency: null,
  units: null,
  actorName: null,
  donorName: null,
  waveNumber: null,
} as const;

/** Everything that happened at the hospital in the range, newest first. */
export async function fetchHospitalActivity(
  hospitalId: number,
  days: RangeDays,
): Promise<ActivityEvent[]> {
  const supabase = createStaffClient();
  const since = rangeStartIso(days);
  const nowIso = new Date().toISOString();

  const [requestsRes, responsesRes, wavesRes, inventoryRes] = await Promise.all([
    supabase
      .from("blood_requests")
      .select(
        "id, created_at, updated_at, expires_at, status, urgency, units_needed, blood_types ( code ), hospital_staff ( name )",
      )
      .eq("hospital_id", hospitalId)
      .or(`created_at.gte.${since},updated_at.gte.${since},expires_at.gte.${since}`)
      .limit(1000),
    supabase
      .from("donor_responses")
      .select(
        "id, status, responded_at, arrived_at, donated_at, donors ( name ), blood_requests!inner ( id, hospital_id, blood_types ( code ) )",
      )
      .eq("blood_requests.hospital_id", hospitalId)
      .or(`responded_at.gte.${since},arrived_at.gte.${since},donated_at.gte.${since}`)
      .limit(2000),
    supabase
      .from("alert_waves")
      .select(
        "id, wave_number, donors_alerted, dispatched_at, blood_requests!inner ( id, hospital_id, blood_types ( code ) )",
      )
      .eq("blood_requests.hospital_id", hospitalId)
      .gte("dispatched_at", since)
      .limit(1000),
    supabase
      .from("blood_inventory")
      .select("id, units_available, updated_at, blood_types ( code )")
      .eq("hospital_id", hospitalId)
      .gte("updated_at", since),
  ]);

  for (const res of [requestsRes, responsesRes, wavesRes, inventoryRes]) {
    if (res.error) throw toApiError(res.error);
  }

  const events: ActivityEvent[] = [];
  const inRange = (t: string | null) => t != null && t >= since && t <= nowIso;

  for (const r of (requestsRes.data ?? []) as unknown as ActivityRequestRow[]) {
    const base = {
      ...EMPTY,
      requestId: r.id,
      bloodType: codeOf(r.blood_types),
      urgency: r.urgency,
      units: r.units_needed,
    };
    if (inRange(r.created_at)) {
      events.push({
        ...base,
        id: `req-${r.id}-posted`,
        kind: "request_posted",
        at: r.created_at,
        actorName: one(r.hospital_staff)?.name ?? null,
      });
    }
    if (r.status === "fulfilled" && inRange(r.updated_at)) {
      events.push({ ...base, id: `req-${r.id}-fulfilled`, kind: "request_fulfilled", at: r.updated_at });
    } else if (r.status === "cancelled" && inRange(r.updated_at)) {
      events.push({ ...base, id: `req-${r.id}-cancelled`, kind: "request_cancelled", at: r.updated_at });
    } else if (
      (r.status === "expired" || r.status === "open" || r.status === "partially_fulfilled") &&
      inRange(r.expires_at)
    ) {
      events.push({ ...base, id: `req-${r.id}-expired`, kind: "request_expired", at: r.expires_at });
    }
  }

  for (const r of (responsesRes.data ?? []) as unknown as ActivityResponseRow[]) {
    const request = one(r.blood_requests);
    const base = {
      ...EMPTY,
      requestId: request?.id ?? null,
      bloodType: request ? codeOf(request.blood_types) : null,
      donorName: one(r.donors)?.name ?? null,
    };
    if (r.responded_at && inRange(r.responded_at) && r.status !== "no_response") {
      events.push({
        ...base,
        id: `resp-${r.id}-${r.status}`,
        kind: r.status === "accepted" ? "donor_accepted" : "donor_declined",
        at: r.responded_at,
      });
    }
    if (inRange(r.arrived_at)) {
      events.push({ ...base, id: `resp-${r.id}-arrived`, kind: "donor_arrived", at: r.arrived_at! });
    }
    if (inRange(r.donated_at)) {
      events.push({ ...base, id: `resp-${r.id}-donated`, kind: "donation_confirmed", at: r.donated_at! });
    }
  }

  for (const w of (wavesRes.data ?? []) as unknown as ActivityWaveRow[]) {
    if (!inRange(w.dispatched_at)) continue;
    const request = one(w.blood_requests);
    events.push({
      ...EMPTY,
      id: `wave-${w.id}`,
      kind: "wave_sent",
      at: w.dispatched_at!,
      requestId: request?.id ?? null,
      bloodType: request ? codeOf(request.blood_types) : null,
      units: w.donors_alerted,
      waveNumber: w.wave_number,
    });
  }

  for (const i of (inventoryRes.data ?? []) as unknown as ActivityInventoryRow[]) {
    if (!inRange(i.updated_at)) continue;
    events.push({
      ...EMPTY,
      id: `stock-${i.id}-${i.updated_at}`,
      kind: "stock_updated",
      at: i.updated_at,
      bloodType: codeOf(i.blood_types),
      units: i.units_available,
    });
  }

  return events.sort((a, b) => b.at.localeCompare(a.at));
}
