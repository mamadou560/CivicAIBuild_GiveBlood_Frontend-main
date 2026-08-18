import { http, HttpResponse } from "msw";

import {
  ACTIVE_REQUESTS_FIXTURE,
  ADMIN_DONORS_FIXTURE,
  ADMIN_FIXTURE,
  ADMIN_INVENTORY_FIXTURE,
  ADMIN_REQUESTS_FIXTURE,
  ADMIN_STAFF_FIXTURE,
  ADMIN_STATS_OVERVIEW_FIXTURE,
  DONATION_HISTORY_FIXTURE,
  DONOR_ME_FIXTURE,
  HOSPITAL_FIXTURES,
  MOCK_ADMIN_PASSWORD,
  MOCK_ADMIN_TOKEN,
} from "./fixtures";

const BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000/api/v1";

const url = (path: string) => `${BASE_URL}${path}`;

const MOCK_TOKEN = "mock.donor.token.fatou";
const MOCK_OTP = "482910";

/** Phones already registered in the "backend". Seeded with the fixture donor. */
const registeredPhones = new Set<string>([DONOR_ME_FIXTURE.phone!]);

/** OTP state per phone, re-initialized on each send. */
interface OtpState {
  code: string;
  expiresAt: number;
  attemptsRemaining: number;
  sendTimestamps: number[];
}

const OTP_TTL_MS = 5 * 60 * 1000;
const OTP_VERIFY_ATTEMPTS = 3;
const OTP_SENDS_PER_MINUTE = 3;

const otpStateByPhone = new Map<string, OtpState>();

let donor = { ...DONOR_ME_FIXTURE };
const responses = new Map<number, "accepted" | "declined">();
const adminDonors = ADMIN_DONORS_FIXTURE.map((d) => ({ ...d }));
const adminDonorActive = new Map<number, boolean>(
  adminDonors.map((d) => [d.id!, true]),
);
const adminRequests = ADMIN_REQUESTS_FIXTURE.map((r) => ({ ...r }));
const adminStaff = ADMIN_STAFF_FIXTURE.map((s) => ({ ...s }));

function success<T>(data: T, meta?: Record<string, unknown>) {
  return HttpResponse.json(meta ? { data, meta } : { data });
}

function apiError(
  status: number,
  code: string,
  message: string,
  details?: Record<string, string[]>,
) {
  return HttpResponse.json(
    { error: { code, message, details } },
    { status },
  );
}

function now() {
  return Date.now();
}

function enforceSendRateLimit(phone: string): number | null {
  const state = otpStateByPhone.get(phone);
  const stamps = (state?.sendTimestamps ?? []).filter(
    (t) => now() - t < 60_000,
  );
  if (stamps.length >= OTP_SENDS_PER_MINUTE) {
    return Math.ceil((60_000 - (now() - stamps[0])) / 1000);
  }
  return null;
}

function issueOtp(phone: string): OtpState {
  const prior = otpStateByPhone.get(phone);
  const stamps = (prior?.sendTimestamps ?? []).filter(
    (t) => now() - t < 60_000,
  );
  stamps.push(now());
  const next: OtpState = {
    code: MOCK_OTP,
    expiresAt: now() + OTP_TTL_MS,
    attemptsRemaining: OTP_VERIFY_ATTEMPTS,
    sendTimestamps: stamps,
  };
  otpStateByPhone.set(phone, next);
  return next;
}

export const handlers = [
  // ---- Auth (Donor) ----
  http.post(url("/auth/donor/otp/send"), async ({ request }) => {
    const body = (await request.json()) as { phone?: string };
    const phone = body.phone ?? "";
    const retryAfter = enforceSendRateLimit(phone);
    if (retryAfter !== null) {
      return apiError(429, "RATE_LIMITED", "Too many code requests", {
        retry_after: [String(retryAfter)],
      });
    }
    issueOtp(phone);
    return success({ message: "OTP sent", expires_in: OTP_TTL_MS / 1000 });
  }),

  http.post(url("/auth/donor/otp/verify"), async ({ request }) => {
    const body = (await request.json()) as { phone?: string; otp?: string };
    const phone = body.phone ?? "";
    const state = otpStateByPhone.get(phone);

    if (!state || now() > state.expiresAt) {
      return apiError(401, "OTP_EXPIRED", "That code expired");
    }
    if (state.attemptsRemaining <= 0) {
      return apiError(429, "RATE_LIMITED", "Too many attempts", {
        retry_after: ["60"],
      });
    }
    if (body.otp !== state.code) {
      state.attemptsRemaining -= 1;
      return apiError(401, "OTP_INVALID", "Invalid code", {
        attempts_remaining: [String(state.attemptsRemaining)],
      });
    }

    otpStateByPhone.delete(phone);
    donor = { ...donor, phone };
    return success({ token: MOCK_TOKEN, donor });
  }),

  http.post(url("/auth/donor/logout"), () => new HttpResponse(null, { status: 204 })),

  // ---- Donors ----
  http.post(url("/donors"), async ({ request }) => {
    const body = (await request.json()) as Partial<typeof donor>;
    const phone = body.phone ?? "";

    if (registeredPhones.has(phone) && phone !== donor.phone) {
      return apiError(409, "CONFLICT", "That phone is already registered", {
        phone: ["Already registered"],
      });
    }

    registeredPhones.add(phone);
    donor = {
      ...donor,
      ...body,
      id: donor.id,
      is_verified: false,
      is_available: true,
      total_donations: 0,
      last_donation_date: null,
      next_eligible_date: null,
      is_eligible: true,
    };
    return HttpResponse.json({ data: donor }, { status: 201 });
  }),

  http.get(url("/donors/me"), () => success(donor)),
  http.put(url("/donors/me"), async ({ request }) => {
    const body = (await request.json()) as Partial<typeof donor>;
    donor = { ...donor, ...body };
    return success(donor);
  }),
  http.put(url("/donors/me/availability"), async ({ request }) => {
    const body = (await request.json()) as { is_available: boolean };
    donor = { ...donor, is_available: body.is_available };
    return success(donor);
  }),
  http.get(url("/donors/me/donations"), () => success(DONATION_HISTORY_FIXTURE)),

  // ---- Donor Requests ----
  http.get(url("/donor/requests/active"), () =>
    success(
      ACTIVE_REQUESTS_FIXTURE.map((r) => ({
        ...r,
        my_response: (r.id !== undefined ? responses.get(r.id) : undefined) ?? null,
      })),
    ),
  ),
  http.get(url("/donor/requests/:id"), ({ params }) => {
    const id = Number(params.id);
    const match = ACTIVE_REQUESTS_FIXTURE.find((r) => r.id === id);
    if (!match) return apiError(404, "NOT_FOUND", "Request not found");
    const myResponse = responses.get(id) ?? null;
    return success({
      ...match,
      my_response: myResponse,
      contact_name: myResponse === "accepted" ? "Sowe" : null,
      contact_phone: myResponse === "accepted" ? "+2207721100" : null,
    });
  }),
  http.post(url("/donor/requests/:id/respond"), async ({ params, request }) => {
    const id = Number(params.id);
    if (responses.has(id)) {
      return apiError(409, "CONFLICT", "Already responded");
    }
    const body = (await request.json()) as { status: "accepted" | "declined" };
    responses.set(id, body.status);
    return success({
      id: Date.now(),
      blood_request_id: id,
      donor_id: donor.id,
      status: body.status,
      responded_at: new Date().toISOString(),
    });
  }),

  // ---- Centres (public) ----
  http.get(url("/centres"), () => success(HOSPITAL_FIXTURES)),

  // ---- Auth (Admin) ----
  http.post(url("/auth/admin/login"), async ({ request }) => {
    const body = (await request.json()) as {
      email?: string;
      password?: string;
    };
    if (
      body.email === ADMIN_FIXTURE.email &&
      body.password === MOCK_ADMIN_PASSWORD
    ) {
      return success({ token: MOCK_ADMIN_TOKEN, admin: ADMIN_FIXTURE });
    }
    return apiError(401, "UNAUTHENTICATED", "Invalid email or password");
  }),

  http.post(url("/auth/admin/logout"), () => new HttpResponse(null, { status: 204 })),

  // ---- Admin ----
  http.get(url("/admin/stats/overview"), () =>
    success(ADMIN_STATS_OVERVIEW_FIXTURE),
  ),

  http.get(url("/admin/stats/inventory"), () =>
    success(ADMIN_INVENTORY_FIXTURE),
  ),

  http.get(url("/admin/donors"), ({ request }) => {
    const params = new URL(request.url).searchParams;
    const search = (params.get("search") ?? "").toLowerCase();
    const bloodType = params.get("blood_type");
    const city = params.get("city");
    const isVerified = params.get("is_verified");
    const page = Number(params.get("page") ?? "1");
    const perPage = Number(params.get("per_page") ?? "25");

    let rows = adminDonors.map((d) => ({
      ...d,
      is_active: adminDonorActive.get(d.id!) !== false,
    }));
    // Active first, then stable by id
    rows.sort((a, b) => {
      if (a.is_active !== b.is_active) return a.is_active ? -1 : 1;
      return (a.id ?? 0) - (b.id ?? 0);
    });

    if (search) {
      rows = rows.filter(
        (d) =>
          d.name?.toLowerCase().includes(search) ||
          d.phone?.toLowerCase().includes(search),
      );
    }
    if (bloodType) {
      rows = rows.filter((d) => d.blood_type === bloodType);
    }
    if (city) {
      rows = rows.filter((d) => d.city === city);
    }
    if (isVerified === "true") {
      rows = rows.filter((d) => d.is_verified);
    } else if (isVerified === "false") {
      rows = rows.filter((d) => !d.is_verified);
    }

    const total = rows.length;
    const start = (page - 1) * perPage;
    return success(rows.slice(start, start + perPage), {
      page,
      per_page: perPage,
      total,
    });
  }),

  http.put(url("/admin/donors/:id/status"), async ({ params, request }) => {
    const id = Number(params.id);
    const body = (await request.json()) as { is_active?: boolean };
    if (!adminDonors.some((d) => d.id === id)) {
      return apiError(404, "NOT_FOUND", "Donor not found");
    }
    adminDonorActive.set(id, Boolean(body.is_active));
    return success({ id, is_active: Boolean(body.is_active) });
  }),

  http.get(url("/admin/hospitals"), () => success(HOSPITAL_FIXTURES)),

  http.get(url("/admin/hospitals/:id/staff"), ({ params }) => {
    const id = Number(params.id);
    if (!HOSPITAL_FIXTURES.some((h) => h.id === id)) {
      return apiError(404, "NOT_FOUND", "Hospital not found");
    }
    const staff = adminStaff.filter((s) => s.hospital_id === id);
    return success(staff);
  }),

  http.post(url("/admin/hospitals/:id/staff"), async ({ params, request }) => {
    const id = Number(params.id);
    if (!HOSPITAL_FIXTURES.some((h) => h.id === id)) {
      return apiError(404, "NOT_FOUND", "Hospital not found");
    }
    const body = (await request.json()) as {
      name?: string;
      email?: string;
      password?: string;
      phone?: string;
      role?: "admin" | "staff";
    };

    const details: Record<string, string[]> = {};
    if (!body.name?.trim()) details.name = ["Enter a name"];
    if (!body.email?.trim()) details.email = ["Enter a valid email"];
    if (!body.password || body.password.length < 8) {
      details.password = ["Use at least 8 characters"];
    }
    if (!body.phone || !/^\+220\d{7}$/.test(body.phone)) {
      details.phone = ["Enter a valid Gambian number"];
    }
    if (body.role !== "admin" && body.role !== "staff") {
      details.role = ["Select a role"];
    }
    if (Object.keys(details).length > 0) {
      return apiError(422, "VALIDATION_FAILED", "Validation failed", details);
    }

    if (
      adminStaff.some(
        (s) => s.email?.toLowerCase() === body.email!.trim().toLowerCase(),
      )
    ) {
      return apiError(409, "CONFLICT", "Email already registered", {
        email: ["That email is already registered"],
      });
    }

    const created = {
      id: Math.max(0, ...adminStaff.map((s) => s.id ?? 0)) + 1,
      hospital_id: id,
      name: body.name!.trim(),
      email: body.email!.trim(),
      phone: body.phone!,
      role: body.role!,
      is_active: true,
    };
    adminStaff.push(created);
    return HttpResponse.json({ data: created }, { status: 201 });
  }),

  http.get(url("/admin/requests"), ({ request }) => {
    const params = new URL(request.url).searchParams;
    const status = params.get("status");
    const hospitalId = params.get("hospital_id");
    const page = Number(params.get("page") ?? "1");
    const perPage = Number(params.get("per_page") ?? "25");

    let rows = [...adminRequests];
    if (status) {
      rows = rows.filter((r) => r.status === status);
    }
    if (hospitalId) {
      rows = rows.filter((r) => r.hospital_id === Number(hospitalId));
    }

    const total = rows.length;
    const start = (page - 1) * perPage;
    return success(rows.slice(start, start + perPage), {
      page,
      per_page: perPage,
      total,
    });
  }),

  http.put(url("/admin/requests/:id/cancel"), ({ params }) => {
    const id = Number(params.id);
    const index = adminRequests.findIndex((r) => r.id === id);
    if (index < 0) return apiError(404, "NOT_FOUND", "Request not found");
    const current = adminRequests[index];
    if (current.status !== "open") {
      return apiError(409, "CONFLICT", "Only open requests can be cancelled");
    }
    const updated = { ...current, status: "cancelled" as const };
    adminRequests[index] = updated;
    return success(updated);
  }),
];
