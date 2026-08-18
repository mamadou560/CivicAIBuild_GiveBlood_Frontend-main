import bcrypt from "bcrypt";

import { pool } from "../db/pool.js";
import { AppError } from "../lib/errors.js";
import { signToken } from "../lib/jwt.js";
import type { ApiHospital } from "../types/domain.js";
import type { ApiHospitalStaff, StaffRow } from "../types/requests.js";

type StaffWithHospital = StaffRow & {
  hospital_name: string;
  hospital_city: string;
  hospital_region: string;
  hospital_latitude: number;
  hospital_longitude: number;
  hospital_phone: string;
  hospital_operating_hours: string;
  hospital_is_active: 0 | 1;
};

function toApiStaff(row: StaffRow): ApiHospitalStaff {
  return {
    id: row.id,
    hospital_id: row.hospital_id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    role: row.role,
    is_active: Boolean(row.is_active),
  };
}

function toApiHospital(row: StaffWithHospital): ApiHospital {
  return {
    id: row.hospital_id,
    name: row.hospital_name,
    city: row.hospital_city,
    region: row.hospital_region,
    latitude: Number(row.hospital_latitude),
    longitude: Number(row.hospital_longitude),
    phone: row.hospital_phone,
    operating_hours: row.hospital_operating_hours,
    is_active: Boolean(row.hospital_is_active),
  };
}

export async function findStaffByEmail(email: string): Promise<StaffRow | null> {
  const [rows] = await pool.query<StaffRow[]>(
    "SELECT * FROM hospital_staff WHERE email = ? AND is_active = 1 LIMIT 1",
    [email],
  );
  return rows[0] ?? null;
}

export async function findStaffById(id: number): Promise<StaffWithHospital | null> {
  const [rows] = await pool.query<StaffWithHospital[]>(
    `SELECT s.*,
            h.name AS hospital_name,
            h.city AS hospital_city,
            h.region AS hospital_region,
            h.latitude AS hospital_latitude,
            h.longitude AS hospital_longitude,
            h.phone AS hospital_phone,
            h.operating_hours AS hospital_operating_hours,
            h.is_active AS hospital_is_active
     FROM hospital_staff s
     JOIN hospitals h ON h.id = s.hospital_id
     WHERE s.id = ? AND s.is_active = 1 LIMIT 1`,
    [id],
  );
  return rows[0] ?? null;
}

export async function loginStaff(email: string, password: string) {
  const staff = await findStaffByEmail(email);
  if (!staff) {
    throw new AppError(401, "UNAUTHENTICATED", "Invalid email or password");
  }

  const valid = await bcrypt.compare(password, staff.password);
  if (!valid) {
    throw new AppError(401, "UNAUTHENTICATED", "Invalid email or password");
  }

  const withHospital = await findStaffById(staff.id);
  if (!withHospital) {
    throw new AppError(500, "SERVER_ERROR", "Staff hospital not found");
  }

  const token = signToken({ sub: staff.id, type: "staff" });

  return {
    token,
    staff: toApiStaff(staff),
    hospital: toApiHospital(withHospital),
  };
}
