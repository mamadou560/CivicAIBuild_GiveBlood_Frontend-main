import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { z } from "zod";

import { pool } from "../db/pool.js";
import { AppError, validationError } from "../lib/errors.js";
import { getBloodTypeId, DONOR_BLOOD_TYPE_JOIN, DONOR_BLOOD_TYPE_SELECT } from "../lib/blood-types.js";
import type { ApiDonationRecord, DonorRow } from "../types/domain.js";
import { findCity } from "../db/seed-data.js";
import { toApiDonor } from "../utils/donor-mapper.js";

const phoneRegex = /^\+220\d{7}$/;

export const createDonorSchema = z.object({
  name: z.string().min(2).max(120),
  phone: z.string().regex(phoneRegex),
  blood_type: z.enum(["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-", "unknown"]),
  age: z.number().int().min(18).max(65),
  gender: z.enum(["male", "female"]),
  city: z.string().min(1),
  latitude: z.number().nullable().optional(),
  longitude: z.number().nullable().optional(),
  notification_pref: z.enum(["sms", "whatsapp", "both"]),
});

export const updateDonorSchema = z
  .object({
    name: z.string().min(2).max(120).optional(),
    phone: z.string().regex(phoneRegex).optional(),
    city: z.string().min(1).optional(),
    latitude: z.number().nullable().optional(),
    longitude: z.number().nullable().optional(),
    notification_pref: z.enum(["sms", "whatsapp", "both"]).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field required",
  });

export async function findDonorByPhone(phone: string): Promise<DonorRow | null> {
  const [rows] = await pool.query<DonorRow[]>(
    `SELECT d.*, ${DONOR_BLOOD_TYPE_SELECT}
     FROM donors d
     ${DONOR_BLOOD_TYPE_JOIN}
     WHERE d.phone = ? AND d.is_active = 1 LIMIT 1`,
    [phone],
  );
  return rows[0] ?? null;
}

export async function findDonorById(id: number): Promise<DonorRow | null> {
  const [rows] = await pool.query<DonorRow[]>(
    `SELECT d.*, ${DONOR_BLOOD_TYPE_SELECT}
     FROM donors d
     ${DONOR_BLOOD_TYPE_JOIN}
     WHERE d.id = ? AND d.is_active = 1 LIMIT 1`,
    [id],
  );
  return rows[0] ?? null;
}

export async function createDonor(input: z.infer<typeof createDonorSchema>) {
  const existing = await findDonorByPhone(input.phone);
  if (existing) {
    throw new AppError(409, "CONFLICT", "That phone is already registered", {
      phone: ["Already registered"],
    });
  }

  let latitude = input.latitude ?? null;
  let longitude = input.longitude ?? null;
  if (latitude === null || longitude === null) {
    const city = findCity(input.city);
    if (city) {
      latitude = city.latitude;
      longitude = city.longitude;
    }
  }

  const bloodTypeId = await getBloodTypeId(input.blood_type);

  const [result] = await pool.query<ResultSetHeader>(
    `INSERT INTO donors (name, phone, blood_type_id, age, gender, city, latitude, longitude, notification_pref)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      input.name,
      input.phone,
      bloodTypeId,
      input.age,
      input.gender,
      input.city,
      latitude,
      longitude,
      input.notification_pref,
    ],
  );

  const donor = await findDonorById(result.insertId);
  if (!donor) throw new AppError(500, "SERVER_ERROR", "Failed to create donor");
  return toApiDonor(donor);
}

export async function updateDonor(id: number, input: z.infer<typeof updateDonorSchema>) {
  const current = await findDonorById(id);
  if (!current) throw new AppError(404, "NOT_FOUND", "Donor not found");

  if (input.phone && input.phone !== current.phone) {
    const conflict = await findDonorByPhone(input.phone);
    if (conflict) {
      throw new AppError(409, "CONFLICT", "That phone is already registered", {
        phone: ["Already registered"],
      });
    }
  }

  const fields: string[] = [];
  const values: unknown[] = [];

  for (const [key, value] of Object.entries(input)) {
    if (value !== undefined) {
      fields.push(`${key} = ?`);
      values.push(value);
    }
  }

  if (fields.length === 0) {
    throw validationError({ body: ["At least one field required"] });
  }

  values.push(id);
  await pool.query(`UPDATE donors SET ${fields.join(", ")} WHERE id = ?`, values);

  const updated = await findDonorById(id);
  if (!updated) throw new AppError(404, "NOT_FOUND", "Donor not found");
  return toApiDonor(updated);
}

export async function setAvailability(id: number, isAvailable: boolean) {
  await pool.query("UPDATE donors SET is_available = ? WHERE id = ?", [
    isAvailable ? 1 : 0,
    id,
  ]);
  const donor = await findDonorById(id);
  if (!donor) throw new AppError(404, "NOT_FOUND", "Donor not found");
  return toApiDonor(donor);
}

export async function getDonationHistory(donorId: number): Promise<ApiDonationRecord[]> {
  const [rows] = await pool.query<
    (RowDataPacket & {
      id: number;
      hospital_name: string;
      blood_type: string;
      donated_at: Date;
    })[]
  >(
    `SELECT d.id, h.name AS hospital_name, bt.code AS blood_type, d.donated_at
     FROM donations d
     JOIN hospitals h ON h.id = d.hospital_id
     JOIN blood_types bt ON bt.id = d.blood_type_id
     WHERE d.donor_id = ?
     ORDER BY d.donated_at DESC`,
    [donorId],
  );

  return rows.map((r) => ({
    id: r.id,
    hospital_name: r.hospital_name,
    blood_type: r.blood_type as ApiDonationRecord["blood_type"],
    donated_at: new Date(r.donated_at).toISOString(),
  }));
}

export async function listCentres() {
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
  >("SELECT * FROM hospitals WHERE is_active = 1 ORDER BY name");

  return rows.map((h) => ({
    id: h.id,
    name: h.name,
    city: h.city,
    region: h.region,
    latitude: Number(h.latitude),
    longitude: Number(h.longitude),
    phone: h.phone,
    operating_hours: h.operating_hours,
    is_active: Boolean(h.is_active),
  }));
}
