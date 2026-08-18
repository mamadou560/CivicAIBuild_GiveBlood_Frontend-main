import type { BloodType } from "@/lib/constants/blood-types";
import { BLOOD_TYPES } from "@/lib/constants/blood-types";
import { ApiError } from "@/lib/api/errors";
import { createStaffClient } from "@/lib/supabase/staff-client";

export type InventoryStatus = "ok" | "low" | "critical" | "empty";

export interface StaffInventoryItem {
  blood_type: BloodType;
  blood_type_id: number;
  units_available: number;
  threshold_low: number;
  threshold_critical: number;
  status: InventoryStatus;
  updated_at: string | null;
}

export function inventoryStatus(
  units: number,
  thresholdLow: number,
  thresholdCritical: number,
): InventoryStatus {
  if (units <= 0) return "empty";
  if (units <= thresholdCritical) return "critical";
  if (units < thresholdLow) return "low";
  return "ok";
}

type InventoryRow = {
  id: number;
  blood_type_id: number;
  units_available: number;
  threshold_low: number;
  threshold_critical: number;
  updated_at: string;
  blood_types: { code: string; id: number } | { code: string; id: number }[] | null;
};

export async function listStaffInventory(
  hospitalId: number,
): Promise<StaffInventoryItem[]> {
  const supabase = createStaffClient();

  const [{ data: types, error: typesError }, { data: rows, error }] =
    await Promise.all([
      supabase
        .from("blood_types")
        .select("id, code, sort_order")
        .neq("code", "any")
        .order("sort_order", { ascending: true }),
      supabase
        .from("blood_inventory")
        .select(
          `
          id, blood_type_id, units_available, threshold_low, threshold_critical, updated_at,
          blood_types ( id, code )
        `,
        )
        .eq("hospital_id", hospitalId),
    ]);

  if (typesError) {
    throw new ApiError(500, {
      code: "SERVER_ERROR",
      message: typesError.message,
    });
  }
  if (error) {
    throw new ApiError(error.code === "42501" ? 403 : 500, {
      code: error.code === "42501" ? "FORBIDDEN" : "SERVER_ERROR",
      message: error.message,
    });
  }

  const byTypeId = new Map<number, InventoryRow>();
  for (const row of (rows ?? []) as unknown as InventoryRow[]) {
    byTypeId.set(row.blood_type_id, row);
  }

  const items: StaffInventoryItem[] = [];
  for (const type of types ?? []) {
    if (!BLOOD_TYPES.includes(type.code as BloodType)) continue;
    const row = byTypeId.get(type.id);
    const units = row?.units_available ?? 0;
    const thresholdLow = row?.threshold_low ?? 3;
    const thresholdCritical = row?.threshold_critical ?? 1;
    items.push({
      blood_type: type.code as BloodType,
      blood_type_id: type.id,
      units_available: units,
      threshold_low: thresholdLow,
      threshold_critical: thresholdCritical,
      status: inventoryStatus(units, thresholdLow, thresholdCritical),
      updated_at: row?.updated_at ?? null,
    });
  }

  return items;
}

export async function upsertStaffInventory(
  hospitalId: number,
  staffId: number,
  updates: { blood_type_id: number; units_available: number }[],
): Promise<void> {
  if (updates.length === 0) return;

  for (const row of updates) {
    if (!Number.isInteger(row.units_available) || row.units_available < 0) {
      throw new ApiError(400, {
        code: "VALIDATION_FAILED",
        message: "Units must be a non-negative whole number.",
        details: {
          units_available: ["Units must be a non-negative whole number."],
        },
      });
    }
  }

  const supabase = createStaffClient();
  const now = new Date().toISOString();
  const payload = updates.map((row) => ({
    hospital_id: hospitalId,
    blood_type_id: row.blood_type_id,
    units_available: row.units_available,
    updated_by: staffId,
    updated_at: now,
  }));

  const { error } = await supabase.from("blood_inventory").upsert(payload, {
    onConflict: "hospital_id,blood_type_id",
  });

  if (error) {
    throw new ApiError(error.code === "42501" ? 403 : 500, {
      code: error.code === "42501" ? "FORBIDDEN" : "SERVER_ERROR",
      message: error.message,
    });
  }
}
