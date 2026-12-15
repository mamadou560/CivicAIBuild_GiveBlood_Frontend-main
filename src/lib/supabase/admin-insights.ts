import { ApiError } from "@/lib/api/errors";
import { callRoute } from "@/lib/api/route-client";
import { BLOOD_TYPES } from "@/lib/constants/blood-types";
import {
  dayKey,
  dayKeys,
  median,
  monthKey,
  monthKeys,
  percent,
  rangeStartIso,
} from "@/lib/reports/date-range";
import { createAdminPortalClient } from "@/lib/supabase/admin-client";

type Urgency = "critical" | "urgent" | "routine";
type RequestStatus =
  | "open"
  | "partially_fulfilled"
  | "fulfilled"
  | "expired"
  | "cancelled";
type CodeRel = { code: string } | { code: string }[] | null;

function one<T>(rel: T | T[] | null | undefined): T | null {
  if (!rel) return null;
  return Array.isArray(rel) ? (rel[0] ?? null) : rel;
}
const codeOf = (rel: CodeRel) => one(rel)?.code ?? "unknown";

function toApiError(error: { code?: string; message?: string }): ApiError {
  const forbidden = error.code === "42501";
  return new ApiError(forbidden ? 403 : 500, {
    code: forbidden ? "FORBIDDEN" : "SERVER_ERROR",
    message: error.message ?? "Request failed",
  });
}

/* ------------------------------------------------------------------------ */
/* National analytics                                                       */
/* ------------------------------------------------------------------------ */

export interface AnalyticsRequestRecord {
  id: number;
  createdAt: string;
  hospital: string;
  region: string;
  bloodType: string;
  urgency: Urgency;
  status: RequestStatus;
  unitsNeeded: number;
  unitsFulfilled: number;
  donorsAlerted: number;
  donorsAccepted: number;
}

export interface AnalyticsDonationRecord {
  donatedAt: string;
  hospital: string;
  region: string;
  bloodType: string;
}

export interface NationalAnalytics {
  days: number;
  granularity: "day" | "month";
  newDonors: number;
  activeDonors: number;
  availableDonors: number;
  requests: number;
  fulfilmentRate: number | null;
  acceptanceRate: number | null;
  medianMinutesToAccept: number | null;
  donations: number;
  notificationsSent: number;
  notificationsFailed: number;
  series: { bucket: string; donors: number; requests: number; donations: number }[];
  bloodTypes: {
    bloodType: string;
    unitsRequested: number;
    donations: number;
    activeDonors: number;
  }[];
  regions: {
    region: string;
    requests: number;
    fulfilled: number;
    donations: number;
  }[];
  hospitals: {
    hospital: string;
    region: string;
    requests: number;
    fulfilmentRate: number | null;
    donations: number;
  }[];
  donorCities: { city: string; donors: number }[];
  requestRecords: AnalyticsRequestRecord[];
  donationRecords: AnalyticsDonationRecord[];
}

export async function fetchNationalAnalytics(days: number): Promise<NationalAnalytics> {
  const supabase = createAdminPortalClient();
  const since = rangeStartIso(days);
  const granularity = days > 90 ? "month" : "day";
  const bucketOf = granularity === "month" ? monthKey : dayKey;
  const buckets = granularity === "month" ? monthKeys(days) : dayKeys(days);

  const [hospitalsRes, donorsRes, requestsRes, donationsRes, notificationsRes] =
    await Promise.all([
      supabase.from("hospitals").select("id, name, region"),
      supabase
        .from("donors")
        .select("created_at, city, is_active, is_available, blood_types ( code )")
        .limit(20000),
      supabase
        .from("blood_requests")
        .select(
          "id, created_at, hospital_id, status, urgency, units_needed, units_fulfilled, blood_types ( code ), donor_responses ( status, responded_at )",
        )
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(5000),
      supabase
        .from("donations")
        .select("donated_at, hospital_id, blood_types ( code )")
        .gte("donated_at", since)
        .order("donated_at", { ascending: false })
        .limit(10000),
      supabase
        .from("notification_logs")
        .select("status")
        .gte("created_at", since)
        .limit(20000),
    ]);

  for (const res of [hospitalsRes, donorsRes, requestsRes, donationsRes, notificationsRes]) {
    if (res.error) throw toApiError(res.error);
  }

  const hospitals = new Map(
    (hospitalsRes.data ?? []).map((h) => [h.id, { name: h.name, region: h.region }]),
  );
  const hospitalOf = (id: number) => hospitals.get(id) ?? { name: `#${id}`, region: "—" };

  const series = new Map(buckets.map((b) => [b, { donors: 0, requests: 0, donations: 0 }]));
  const typeStats = new Map<string, { unitsRequested: number; donations: number; activeDonors: number }>(
    BLOOD_TYPES.map((t) => [t, { unitsRequested: 0, donations: 0, activeDonors: 0 }]),
  );
  const regionStats = new Map<string, { requests: number; fulfilled: number; donations: number }>();
  const hospitalStats = new Map<number, { requests: number; fulfilled: number; closed: number; donations: number }>();
  const cityStats = new Map<string, number>();
  const bumpRegion = (region: string) => {
    if (!regionStats.has(region)) regionStats.set(region, { requests: 0, fulfilled: 0, donations: 0 });
    return regionStats.get(region)!;
  };
  const bumpHospital = (id: number) => {
    if (!hospitalStats.has(id)) hospitalStats.set(id, { requests: 0, fulfilled: 0, closed: 0, donations: 0 });
    return hospitalStats.get(id)!;
  };

  // Donors
  let newDonors = 0;
  let activeDonors = 0;
  let availableDonors = 0;
  for (const d of (donorsRes.data ?? []) as unknown as {
    created_at: string;
    city: string;
    is_active: boolean;
    is_available: boolean;
    blood_types: CodeRel;
  }[]) {
    if (d.is_active) {
      activeDonors += 1;
      if (d.is_available) availableDonors += 1;
      cityStats.set(d.city, (cityStats.get(d.city) ?? 0) + 1);
      const t = typeStats.get(codeOf(d.blood_types));
      if (t) t.activeDonors += 1;
    }
    if (d.created_at >= since) {
      newDonors += 1;
      const s = series.get(bucketOf(d.created_at));
      if (s) s.donors += 1;
    }
  }

  // Requests
  let fulfilled = 0;
  let closed = 0;
  let alerted = 0;
  let accepted = 0;
  const minutes: number[] = [];
  const requestRecords: AnalyticsRequestRecord[] = [];
  for (const r of (requestsRes.data ?? []) as unknown as {
    id: number;
    created_at: string;
    hospital_id: number;
    status: RequestStatus;
    urgency: Urgency;
    units_needed: number;
    units_fulfilled: number;
    blood_types: CodeRel;
    donor_responses: { status: string; responded_at: string | null }[] | null;
  }[]) {
    const h = hospitalOf(r.hospital_id);
    const code = codeOf(r.blood_types);
    const responses = r.donor_responses ?? [];
    const acc = responses.filter((x) => x.status === "accepted");
    alerted += responses.length;
    accepted += acc.length;
    const isClosed = r.status === "fulfilled" || r.status === "expired" || r.status === "cancelled";
    if (isClosed) closed += 1;
    if (r.status === "fulfilled") fulfilled += 1;

    const first = acc.map((x) => x.responded_at).filter((t): t is string => Boolean(t)).sort()[0];
    if (first) {
      const m = (new Date(first).getTime() - new Date(r.created_at).getTime()) / 60_000;
      if (m >= 0) minutes.push(m);
    }

    const s = series.get(bucketOf(r.created_at));
    if (s) s.requests += 1;
    const t = typeStats.get(code);
    if (t) t.unitsRequested += r.units_needed;
    const reg = bumpRegion(h.region);
    reg.requests += 1;
    if (r.status === "fulfilled") reg.fulfilled += 1;
    const hs = bumpHospital(r.hospital_id);
    hs.requests += 1;
    if (isClosed) hs.closed += 1;
    if (r.status === "fulfilled") hs.fulfilled += 1;

    requestRecords.push({
      id: r.id,
      createdAt: r.created_at,
      hospital: h.name,
      region: h.region,
      bloodType: code,
      urgency: r.urgency,
      status: r.status,
      unitsNeeded: r.units_needed,
      unitsFulfilled: r.units_fulfilled,
      donorsAlerted: responses.length,
      donorsAccepted: acc.length,
    });
  }

  // Donations
  const donationRecords: AnalyticsDonationRecord[] = [];
  for (const d of (donationsRes.data ?? []) as unknown as {
    donated_at: string;
    hospital_id: number;
    blood_types: CodeRel;
  }[]) {
    const h = hospitalOf(d.hospital_id);
    const code = codeOf(d.blood_types);
    const s = series.get(bucketOf(d.donated_at));
    if (s) s.donations += 1;
    const t = typeStats.get(code);
    if (t) t.donations += 1;
    bumpRegion(h.region).donations += 1;
    bumpHospital(d.hospital_id).donations += 1;
    donationRecords.push({ donatedAt: d.donated_at, hospital: h.name, region: h.region, bloodType: code });
  }

  // Notifications (empty until the admin read policy is applied)
  let notificationsSent = 0;
  let notificationsFailed = 0;
  for (const n of notificationsRes.data ?? []) {
    if (n.status === "failed") notificationsFailed += 1;
    else if (n.status === "sent" || n.status === "delivered") notificationsSent += 1;
  }

  const med = median(minutes);

  return {
    days,
    granularity,
    newDonors,
    activeDonors,
    availableDonors,
    requests: requestRecords.length,
    fulfilmentRate: percent(fulfilled, closed),
    acceptanceRate: percent(accepted, alerted),
    medianMinutesToAccept: med == null ? null : Math.round(med),
    donations: donationRecords.length,
    notificationsSent,
    notificationsFailed,
    series: [...series.entries()].map(([bucket, v]) => ({ bucket, ...v })),
    bloodTypes: [...typeStats.entries()].map(([bloodType, v]) => ({ bloodType, ...v })),
    regions: [...regionStats.entries()]
      .map(([region, v]) => ({ region, ...v }))
      .sort((a, b) => b.requests + b.donations - (a.requests + a.donations)),
    hospitals: [...hospitalStats.entries()]
      .map(([id, v]) => {
        const h = hospitalOf(id);
        return {
          hospital: h.name,
          region: h.region,
          requests: v.requests,
          fulfilmentRate: percent(v.fulfilled, v.closed),
          donations: v.donations,
        };
      })
      .sort((a, b) => b.requests - a.requests),
    donorCities: [...cityStats.entries()]
      .map(([city, donors]) => ({ city, donors }))
      .sort((a, b) => b.donors - a.donors),
    requestRecords,
    donationRecords,
  };
}

/* ------------------------------------------------------------------------ */
/* Users & staff                                                            */
/* ------------------------------------------------------------------------ */

export interface StaffAccount {
  id: number;
  name: string;
  email: string;
  phone: string;
  role: "admin" | "staff";
  is_active: boolean;
  hospital_id: number;
  hospital_name: string;
  created_at: string;
}

export interface AdminAccount {
  id: number;
  name: string;
  email: string;
  role: "super_admin" | "moh_viewer";
  is_active: boolean;
  created_at: string;
}

export async function listAllStaffAccounts(): Promise<StaffAccount[]> {
  const supabase = createAdminPortalClient();
  const { data, error } = await supabase
    .from("hospital_staff")
    .select("id, name, email, phone, role, is_active, hospital_id, created_at, hospitals ( name )")
    .order("name", { ascending: true })
    .limit(5000);
  if (error) throw toApiError(error);

  return ((data ?? []) as unknown as (Omit<StaffAccount, "hospital_name"> & {
    hospitals: { name: string } | { name: string }[] | null;
  })[]).map(({ hospitals, ...rest }) => ({
    ...rest,
    hospital_name: one(hospitals)?.name ?? `#${rest.hospital_id}`,
  }));
}

export async function listAdminAccounts(): Promise<AdminAccount[]> {
  const supabase = createAdminPortalClient();
  const { data, error } = await supabase
    .from("admins")
    .select("id, name, email, role, is_active, created_at")
    .order("name", { ascending: true });
  if (error) throw toApiError(error);
  return data ?? [];
}

export function updateStaffAccountAsAdmin(
  id: number,
  patch: { role?: "admin" | "staff"; is_active?: boolean },
): Promise<StaffAccount> {
  return callRoute<StaffAccount>(`/api/admin/staff/${id}`, "PATCH", patch);
}
