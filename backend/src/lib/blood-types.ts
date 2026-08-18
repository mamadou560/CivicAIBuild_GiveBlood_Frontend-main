import type { RowDataPacket } from "mysql2";

import { pool } from "../db/pool.js";
import { AppError } from "./errors.js";
import type { BloodType } from "../types/domain.js";
import type { BloodTypeWithAny } from "./compatibility.js";

export interface BloodTypeRow extends RowDataPacket {
  id: number;
  code: string;
  label: string;
  sort_order: number;
}

let codeToId = new Map<string, number>();
let idToCode = new Map<number, string>();

export async function loadBloodTypeCache(): Promise<void> {
  const [rows] = await pool.query<BloodTypeRow[]>(
    "SELECT id, code, label, sort_order FROM blood_types ORDER BY sort_order",
  );
  codeToId = new Map(rows.map((r) => [r.code, r.id]));
  idToCode = new Map(rows.map((r) => [r.id, r.code]));
}

export async function getBloodTypeId(code: string): Promise<number> {
  if (codeToId.size === 0) await loadBloodTypeCache();
  const id = codeToId.get(code);
  if (id === undefined) {
    throw new AppError(422, "VALIDATION_FAILED", "Invalid blood type", {
      blood_type: [`Unknown blood type: ${code}`],
    });
  }
  return id;
}

export async function getBloodTypeCode(id: number): Promise<string> {
  if (idToCode.size === 0) await loadBloodTypeCache();
  const code = idToCode.get(id);
  if (!code) {
    throw new AppError(500, "SERVER_ERROR", `Blood type id ${id} not found`);
  }
  return code;
}

export async function listBloodTypes(): Promise<BloodTypeRow[]> {
  const [rows] = await pool.query<BloodTypeRow[]>(
    "SELECT id, code, label, sort_order FROM blood_types ORDER BY sort_order",
  );
  return rows;
}

export async function getBloodTypeIds(codes: readonly string[]): Promise<number[]> {
  return Promise.all(codes.map((code) => getBloodTypeId(code)));
}

/** SQL fragment: join blood_requests to blood_types */
export const REQUEST_BLOOD_TYPE_JOIN = `
  JOIN blood_types bt ON bt.id = br.blood_type_id
`;

export const REQUEST_BLOOD_TYPE_SELECT = `bt.code AS blood_type`;

/** SQL fragment: join donors to blood_types and select code as blood_type */
export const DONOR_BLOOD_TYPE_JOIN = `
  JOIN blood_types bt ON bt.id = d.blood_type_id
`;

export const DONOR_BLOOD_TYPE_SELECT = `bt.code AS blood_type`;

export type DonorBloodTypeCode = BloodType;
export type RequestBloodTypeCode = BloodTypeWithAny;
