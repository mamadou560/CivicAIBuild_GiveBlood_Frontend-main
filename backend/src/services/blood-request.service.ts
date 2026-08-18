import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { z } from "zod";

import { findCity } from "../db/seed-data.js";
import { pool } from "../db/pool.js";
import {
  compatibleDonorTypes,
  isDonorCompatible,
  type BloodTypeWithAny,
} from "../lib/compatibility.js";
import {
  getBloodTypeId,
  getBloodTypeIds,
  REQUEST_BLOOD_TYPE_JOIN,
  REQUEST_BLOOD_TYPE_SELECT,
} from "../lib/blood-types.js";
import { AppError } from "../lib/errors.js";
import { haversineKm, roundDistanceKm } from "../lib/geo.js";
import { findDonorById } from "./donor.service.js";
import type { ApiHospital, BloodType, DonorRow } from "../types/domain.js";
import type {
  ApiBloodRequest,
  ApiDonorRequestView,
  ApiDonorResponse,
  BloodRequestRow,
  DonorResponseRow,
  Urgency,
} from "../types/requests.js";

const WAVE_1_RADIUS_KM = 5;

export const createBloodRequestSchema = z.object({
  blood_type: z.enum(["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-", "any"]),
  units_needed: z.number().int().min(1).max(10),
  urgency: z.enum(["critical", "urgent", "routine"]),
  patient_notes: z.string().max(500).nullable().optional(),
  contact_name: z.string().min(1),
  contact_phone: z.string().min(1),
});

function computeExpiresAt(urgency: Urgency, from = new Date()): Date {
  const ms =
    urgency === "critical"
      ? 2 * 60 * 60 * 1000
      : urgency === "urgent"
        ? 8 * 60 * 60 * 1000
        : 48 * 60 * 60 * 1000;
  return new Date(from.getTime() + ms);
}

function toApiBloodRequest(
  row: BloodRequestRow,
  hospital?: ApiHospital,
): ApiBloodRequest {
  return {
    id: row.id,
    hospital_id: row.hospital_id,
    hospital,
    staff_id: row.staff_id,
    blood_type: row.blood_type,
    units_needed: row.units_needed,
    units_fulfilled: row.units_fulfilled,
    urgency: row.urgency,
    status: row.status,
    contact_name: row.contact_name,
    contact_phone: row.contact_phone,
    current_wave: row.current_wave,
    expires_at: new Date(row.expires_at).toISOString(),
    created_at: new Date(row.created_at).toISOString(),
  };
}

async function findHospitalById(id: number): Promise<ApiHospital | null> {
  const [rows] = await pool.query<
    (RowDataPacket & {
      id: number;
      name: string;
      city: string;
      region: string;
      latitude: number;
      longitude: number;
      phone: string;
      operating_hours: string;
      is_active: 0 | 1;
    })[]
  >("SELECT * FROM hospitals WHERE id = ? LIMIT 1", [id]);

  const h = rows[0];
  if (!h) return null;
  return {
    id: h.id,
    name: h.name,
    city: h.city,
    region: h.region,
    latitude: Number(h.latitude),
    longitude: Number(h.longitude),
    phone: h.phone,
    operating_hours: h.operating_hours,
    is_active: Boolean(h.is_active),
  };
}

export async function findBloodRequestById(id: number): Promise<BloodRequestRow | null> {
  const [rows] = await pool.query<BloodRequestRow[]>(
    `SELECT br.*, ${REQUEST_BLOOD_TYPE_SELECT}
     FROM blood_requests br
     ${REQUEST_BLOOD_TYPE_JOIN}
     WHERE br.id = ? LIMIT 1`,
    [id],
  );
  return rows[0] ?? null;
}

function donorCoordinates(donor: DonorRow): { lat: number; lon: number } {
  if (donor.latitude != null && donor.longitude != null) {
    return { lat: Number(donor.latitude), lon: Number(donor.longitude) };
  }
  const city = findCity(donor.city);
  if (city) return { lat: city.latitude, lon: city.longitude };
  return { lat: 13.4549, lon: -16.579 };
}

async function getMyResponse(
  requestId: number,
  donorId: number,
): Promise<DonorResponseRow | null> {
  const [rows] = await pool.query<DonorResponseRow[]>(
    `SELECT * FROM donor_responses
     WHERE blood_request_id = ? AND donor_id = ? LIMIT 1`,
    [requestId, donorId],
  );
  return rows[0] ?? null;
}

function mapToDonorRequestView(
  row: RowDataPacket & {
    id: number;
    blood_type: BloodTypeWithAny;
    units_needed: number;
    urgency: Urgency;
    status: BloodRequestRow["status"];
    contact_name: string;
    contact_phone: string;
    created_at: Date;
    hospital_name: string;
    hospital_city: string;
    hospital_latitude: number;
    hospital_longitude: number;
    my_response: string | null;
  },
  donorLat: number,
  donorLon: number,
): ApiDonorRequestView {
  const distance = roundDistanceKm(
    haversineKm(
      donorLat,
      donorLon,
      Number(row.hospital_latitude),
      Number(row.hospital_longitude),
    ),
  );

  const accepted = row.my_response === "accepted";

  return {
    id: row.id,
    blood_type: row.blood_type,
    units_needed: row.units_needed,
    urgency: row.urgency,
    status: row.status,
    hospital_name: row.hospital_name,
    hospital_city: row.hospital_city,
    hospital_latitude: Number(row.hospital_latitude),
    hospital_longitude: Number(row.hospital_longitude),
    distance_km: distance,
    contact_name: accepted ? row.contact_name : null,
    contact_phone: accepted ? row.contact_phone : null,
    my_response: (row.my_response as ApiDonorRequestView["my_response"]) ?? null,
    created_at: new Date(row.created_at).toISOString(),
  };
}

export async function listActiveRequestsForDonor(donorId: number): Promise<ApiDonorRequestView[]> {
  const donor = await findDonorById(donorId);
  if (!donor) throw new AppError(404, "NOT_FOUND", "Donor not found");

  const { lat, lon } = donorCoordinates(donor);

  const [rows] = await pool.query<
    (RowDataPacket & {
      id: number;
      blood_type: BloodTypeWithAny;
      units_needed: number;
      urgency: Urgency;
      status: BloodRequestRow["status"];
      contact_name: string;
      contact_phone: string;
      created_at: Date;
      hospital_name: string;
      hospital_city: string;
      hospital_latitude: number;
      hospital_longitude: number;
      my_response: string | null;
    })[]
  >(
    `SELECT br.id, ${REQUEST_BLOOD_TYPE_SELECT}, br.units_needed, br.urgency, br.status,
            br.contact_name, br.contact_phone, br.created_at,
            h.name AS hospital_name, h.city AS hospital_city,
            h.latitude AS hospital_latitude, h.longitude AS hospital_longitude,
            dr.status AS my_response
     FROM blood_requests br
     ${REQUEST_BLOOD_TYPE_JOIN}
     JOIN hospitals h ON h.id = br.hospital_id
     LEFT JOIN donor_responses dr ON dr.blood_request_id = br.id AND dr.donor_id = ?
     WHERE br.status IN ('open', 'partially_fulfilled')
       AND br.expires_at > UTC_TIMESTAMP()
     ORDER BY br.created_at DESC`,
    [donorId],
  );

  return rows
    .filter((r) => isDonorCompatible(donor.blood_type, r.blood_type))
    .map((r) => mapToDonorRequestView(r, lat, lon));
}

export async function getDonorRequestView(
  requestId: number,
  donorId: number,
): Promise<ApiDonorRequestView> {
  const donor = await findDonorById(donorId);
  if (!donor) throw new AppError(404, "NOT_FOUND", "Donor not found");

  const [rows] = await pool.query<
    (RowDataPacket & {
      id: number;
      blood_type: BloodTypeWithAny;
      units_needed: number;
      urgency: Urgency;
      status: BloodRequestRow["status"];
      contact_name: string;
      contact_phone: string;
      created_at: Date;
      hospital_name: string;
      hospital_city: string;
      hospital_latitude: number;
      hospital_longitude: number;
      my_response: string | null;
    })[]
  >(
    `SELECT br.id, ${REQUEST_BLOOD_TYPE_SELECT}, br.units_needed, br.urgency, br.status,
            br.contact_name, br.contact_phone, br.created_at,
            h.name AS hospital_name, h.city AS hospital_city,
            h.latitude AS hospital_latitude, h.longitude AS hospital_longitude,
            dr.status AS my_response
     FROM blood_requests br
     ${REQUEST_BLOOD_TYPE_JOIN}
     JOIN hospitals h ON h.id = br.hospital_id
     LEFT JOIN donor_responses dr ON dr.blood_request_id = br.id AND dr.donor_id = ?
     WHERE br.id = ? LIMIT 1`,
    [donorId, requestId],
  );

  const row = rows[0];
  if (!row) throw new AppError(404, "NOT_FOUND", "Request not found");
  if (!isDonorCompatible(donor.blood_type, row.blood_type)) {
    throw new AppError(403, "FORBIDDEN", "This request does not match your blood type");
  }

  const { lat, lon } = donorCoordinates(donor);
  return mapToDonorRequestView(row, lat, lon);
}

export async function respondToRequest(
  requestId: number,
  donorId: number,
  status: "accepted" | "declined",
): Promise<ApiDonorResponse> {
  const request = await findBloodRequestById(requestId);
  if (!request) throw new AppError(404, "NOT_FOUND", "Request not found");
  if (!["open", "partially_fulfilled"].includes(request.status)) {
    throw new AppError(409, "CONFLICT", "Request is no longer open");
  }

  const donor = await findDonorById(donorId);
  if (!donor) throw new AppError(404, "NOT_FOUND", "Donor not found");
  if (!isDonorCompatible(donor.blood_type, request.blood_type)) {
    throw new AppError(403, "FORBIDDEN", "This request does not match your blood type");
  }

  const existing = await getMyResponse(requestId, donorId);
  if (existing && existing.status !== "no_response") {
    throw new AppError(409, "CONFLICT", "Already responded");
  }

  const now = new Date();

  if (existing) {
    await pool.query(
      `UPDATE donor_responses SET status = ?, responded_at = ? WHERE id = ?`,
      [status, now, existing.id],
    );
    return {
      id: existing.id,
      blood_request_id: requestId,
      donor_id: donorId,
      status,
      responded_at: now.toISOString(),
    };
  }

  const [result] = await pool.query<ResultSetHeader>(
    `INSERT INTO donor_responses (blood_request_id, donor_id, status, responded_at)
     VALUES (?, ?, ?, ?)`,
    [requestId, donorId, status, now],
  );

  return {
    id: result.insertId,
    blood_request_id: requestId,
    donor_id: donorId,
    status,
    responded_at: now.toISOString(),
  };
}

async function dispatchWave1(requestId: number, hospitalId: number, bloodType: BloodTypeWithAny) {
  const hospital = await findHospitalById(hospitalId);
  if (!hospital) return;

  const compatible = compatibleDonorTypes(bloodType);
  if (compatible.length === 0) return;

  const compatibleIds = await getBloodTypeIds(compatible);
  const placeholders = compatibleIds.map(() => "?").join(", ");

  const [donors] = await pool.query<
    (RowDataPacket & { id: number; latitude: number | null; longitude: number | null; city: string })[]
  >(
    `SELECT id, latitude, longitude, city FROM donors
     WHERE is_active = 1 AND is_available = 1
       AND blood_type_id IN (${placeholders})
       AND (next_eligible_date IS NULL OR next_eligible_date <= CURDATE())`,
    compatibleIds,
  );

  const alerted: number[] = [];
  for (const d of donors) {
    let lat = d.latitude != null ? Number(d.latitude) : null;
    let lon = d.longitude != null ? Number(d.longitude) : null;
    if (lat == null || lon == null) {
      const city = findCity(d.city);
      if (city) {
        lat = city.latitude;
        lon = city.longitude;
      }
    }
    if (lat == null || lon == null) continue;

    const dist = haversineKm(lat, lon, hospital.latitude, hospital.longitude);
    if (dist <= WAVE_1_RADIUS_KM) alerted.push(d.id);
  }

  for (const donorId of alerted) {
    await pool.query(
      `INSERT IGNORE INTO donor_responses (blood_request_id, donor_id, status)
       VALUES (?, ?, 'no_response')`,
      [requestId, donorId],
    );
  }

  const now = new Date();
  await pool.query(
    `INSERT INTO alert_waves (blood_request_id, wave_number, radius_km, donors_alerted, status, scheduled_at, dispatched_at)
     VALUES (?, 1, ?, ?, 'dispatched', ?, ?)`,
    [requestId, WAVE_1_RADIUS_KM, alerted.length, now, now],
  );
  await pool.query(
    `UPDATE blood_requests SET wave_1_sent_at = ?, current_wave = 1 WHERE id = ?`,
    [now, requestId],
  );

  if (process.env.NODE_ENV === "development") {
    console.log(`[Wave 1] Request ${requestId}: alerted ${alerted.length} donors within ${WAVE_1_RADIUS_KM}km`);
  }
}

export async function createBloodRequest(
  staffId: number,
  hospitalId: number,
  input: z.infer<typeof createBloodRequestSchema>,
): Promise<ApiBloodRequest> {
  const expiresAt = computeExpiresAt(input.urgency);
  const bloodTypeId = await getBloodTypeId(input.blood_type);

  const [result] = await pool.query<ResultSetHeader>(
    `INSERT INTO blood_requests
       (hospital_id, staff_id, blood_type_id, units_needed, urgency, status,
        patient_notes, contact_name, contact_phone, expires_at)
     VALUES (?, ?, ?, ?, ?, 'open', ?, ?, ?, ?)`,
    [
      hospitalId,
      staffId,
      bloodTypeId,
      input.units_needed,
      input.urgency,
      input.patient_notes ?? null,
      input.contact_name,
      input.contact_phone,
      expiresAt,
    ],
  );

  const requestId = result.insertId;
  await dispatchWave1(requestId, hospitalId, input.blood_type);

  const row = await findBloodRequestById(requestId);
  if (!row) throw new AppError(500, "SERVER_ERROR", "Failed to load created request");

  const hospital = await findHospitalById(hospitalId);
  return toApiBloodRequest(row, hospital ?? undefined);
}

export async function listHospitalRequests(
  hospitalId: number,
  page = 1,
  perPage = 20,
  status?: string,
) {
  const offset = (page - 1) * perPage;
  const params: unknown[] = [hospitalId];
  let statusClause = "";

  if (status) {
    statusClause = " AND br.status = ?";
    params.push(status);
  }

  const [countRows] = await pool.query<(RowDataPacket & { total: number })[]>(
    `SELECT COUNT(*) AS total FROM blood_requests br WHERE br.hospital_id = ?${statusClause}`,
    params,
  );
  const total = countRows[0]?.total ?? 0;

  params.push(perPage, offset);
  const [rows] = await pool.query<BloodRequestRow[]>(
    `SELECT br.*, ${REQUEST_BLOOD_TYPE_SELECT}
     FROM blood_requests br
     ${REQUEST_BLOOD_TYPE_JOIN}
     WHERE br.hospital_id = ?${statusClause}
     ORDER BY br.created_at DESC LIMIT ? OFFSET ?`,
    params,
  );

  const hospital = await findHospitalById(hospitalId);
  return {
    data: rows.map((r) => toApiBloodRequest(r, hospital ?? undefined)),
    meta: { page, per_page: perPage, total },
  };
}

export async function getBloodRequestDetail(requestId: number, hospitalId: number) {
  const row = await findBloodRequestById(requestId);
  if (!row || row.hospital_id !== hospitalId) {
    throw new AppError(404, "NOT_FOUND", "Request not found");
  }

  const hospital = await findHospitalById(hospitalId);

  const [responses] = await pool.query<
    (RowDataPacket & {
      id: number;
      blood_request_id: number;
      donor_id: number;
      status: string;
      responded_at: Date | null;
      arrived_at: Date | null;
      donated_at: Date | null;
      donor_name: string;
      donor_blood_type: BloodType;
      donor_is_verified: 0 | 1;
    })[]
  >(
    `SELECT dr.*, d.name AS donor_name, dbt.code AS donor_blood_type, d.is_verified AS donor_is_verified
     FROM donor_responses dr
     JOIN donors d ON d.id = dr.donor_id
     JOIN blood_types dbt ON dbt.id = d.blood_type_id
     WHERE dr.blood_request_id = ?
     ORDER BY dr.responded_at IS NULL, dr.responded_at DESC`,
    [requestId],
  );

  const [waves] = await pool.query<
    (RowDataPacket & {
      id: number;
      wave_number: number;
      radius_km: number;
      donors_alerted: number;
      status: string;
      scheduled_at: Date;
      dispatched_at: Date | null;
    })[]
  >("SELECT * FROM alert_waves WHERE blood_request_id = ? ORDER BY wave_number", [requestId]);

  return {
    ...toApiBloodRequest(row, hospital ?? undefined),
    patient_notes: row.patient_notes,
    responses: responses.map((r) => ({
      id: r.id,
      blood_request_id: r.blood_request_id,
      donor_id: r.donor_id,
      status: r.status,
      responded_at: r.responded_at ? new Date(r.responded_at).toISOString() : null,
      donor_name: r.donor_name,
      donor_blood_type: r.donor_blood_type,
      donor_is_verified: Boolean(r.donor_is_verified),
      distance_km: 0,
      arrived_at: r.arrived_at ? new Date(r.arrived_at).toISOString() : null,
      donated_at: r.donated_at ? new Date(r.donated_at).toISOString() : null,
    })),
    waves: waves.map((w) => ({
      id: w.id,
      wave_number: w.wave_number,
      radius_km: w.radius_km,
      donors_alerted: w.donors_alerted,
      status: w.status,
      scheduled_at: new Date(w.scheduled_at).toISOString(),
      dispatched_at: w.dispatched_at ? new Date(w.dispatched_at).toISOString() : null,
    })),
  };
}

export async function updateRequestStatus(
  requestId: number,
  hospitalId: number,
  status: "fulfilled" | "cancelled",
) {
  const row = await findBloodRequestById(requestId);
  if (!row || row.hospital_id !== hospitalId) {
    throw new AppError(404, "NOT_FOUND", "Request not found");
  }
  if (["fulfilled", "cancelled", "expired"].includes(row.status)) {
    throw new AppError(409, "CONFLICT", "Request is already closed");
  }

  await pool.query("UPDATE blood_requests SET status = ? WHERE id = ?", [status, requestId]);

  if (status === "cancelled") {
    await pool.query(
      `UPDATE alert_waves SET status = 'cancelled' WHERE blood_request_id = ? AND status = 'pending'`,
      [requestId],
    );
  }

  const updated = await findBloodRequestById(requestId);
  if (!updated) throw new AppError(404, "NOT_FOUND", "Request not found");
  const hospital = await findHospitalById(hospitalId);
  return toApiBloodRequest(updated, hospital ?? undefined);
}

export async function expandRequestWave(requestId: number, hospitalId: number) {
  const row = await findBloodRequestById(requestId);
  if (!row || row.hospital_id !== hospitalId) {
    throw new AppError(404, "NOT_FOUND", "Request not found");
  }
  if (!["open", "partially_fulfilled"].includes(row.status)) {
    throw new AppError(409, "CONFLICT", "Request is not active");
  }

  const nextWave = row.current_wave + 1;
  if (nextWave > 3) {
    throw new AppError(409, "CONFLICT", "All waves have been dispatched");
  }

  const radius = nextWave === 2 ? 15 : 9999;
  const now = new Date();

  await pool.query(
    `INSERT INTO alert_waves (blood_request_id, wave_number, radius_km, donors_alerted, status, scheduled_at, dispatched_at)
     VALUES (?, ?, ?, 0, 'dispatched', ?, ?)`,
    [requestId, nextWave, radius, now, now],
  );

  const waveCol = nextWave === 2 ? "wave_2_sent_at" : "wave_3_sent_at";
  await pool.query(
    `UPDATE blood_requests SET current_wave = ?, ${waveCol} = ? WHERE id = ?`,
    [nextWave, now, requestId],
  );

  const updated = await findBloodRequestById(requestId);
  if (!updated) throw new AppError(404, "NOT_FOUND", "Request not found");
  const hospital = await findHospitalById(hospitalId);
  return toApiBloodRequest(updated, hospital ?? undefined);
}
