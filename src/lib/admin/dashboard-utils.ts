export const ADMIN_BLOOD_TYPES = [
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
  "O+",
  "O-",     
] as const;

export type AdminBloodType = (typeof ADMIN_BLOOD_TYPES)[number];

/** Heatmap cell buckets from admin-dashboard plan Phase 2. */
export type HeatmapStockLevel = "ok" | "low" | "critical" | "empty";

export function heatmapStockLevel(units: number): HeatmapStockLevel {
  if (units <= 0) return "empty";
  if (units === 1) return "critical";
  if (units <= 4) return "low";
  return "ok";
}

export const HEATMAP_LEVEL_CLASS: Record<HeatmapStockLevel, string> = {
  ok: "bg-green-600 text-white",
  low: "bg-amber-500 text-white",
  critical: "bg-red-600 text-white",
  empty: "bg-slate-900 text-white",
};
