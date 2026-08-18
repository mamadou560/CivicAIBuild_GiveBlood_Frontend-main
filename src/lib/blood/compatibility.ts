import type { components } from "@/lib/api/types";

type BloodType = components["schemas"]["BloodType"];
export type BloodTypeWithAny = components["schemas"]["BloodTypeWithAny"];

/** Patient needs → compatible donor blood types (Shared Doc §7) */
const COMPATIBLE_DONORS: Record<string, readonly string[]> = {
  "A+": ["A+", "A-", "O+", "O-"],
  "A-": ["A-", "O-"],
  "B+": ["B+", "B-", "O+", "O-"],
  "B-": ["B-", "O-"],
  "AB+": ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"],
  "AB-": ["A-", "B-", "AB-", "O-"],
  "O+": ["O+", "O-"],
  "O-": ["O-"],
  any: ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"],
};

export function isDonorCompatible(
  donorBloodType: BloodType,
  requestBloodType: BloodTypeWithAny,
): boolean {
  if (donorBloodType === "unknown") return false;
  const compatible = COMPATIBLE_DONORS[requestBloodType];
  return compatible?.includes(donorBloodType) ?? false;
}

export function compatibleDonorTypes(
  requestBloodType: BloodTypeWithAny,
): readonly string[] {
  return COMPATIBLE_DONORS[requestBloodType] ?? [];
}
