export const BLOOD_TYPES = [
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
  "O+",
  "O-",
] as const;

export type BloodType = (typeof BLOOD_TYPES)[number];
export type BloodTypeOrUnknown = BloodType | "unknown";
export type BloodTypeWithAny = BloodType | "any";

/**
 * Compatibility matrix from Shared Domain Doc §7.
 * Key = patient need, value = donor types that can help.
 */
export const COMPATIBILITY: Readonly<Record<BloodTypeWithAny, readonly BloodType[]>> = {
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

/**
 * Inverse lookup: given a donor's type, which patient types can they help.
 * Mirrors Shared Doc §7 but derived rather than hand-written to stay in sync.
 */
export function canHelp(donorType: BloodType): BloodType[] {
  const recipients: BloodType[] = [];
  for (const [patient, donors] of Object.entries(COMPATIBILITY)) {
    if (patient === "any") continue;
    if ((donors as readonly BloodType[]).includes(donorType)) {
      recipients.push(patient as BloodType);
    }
  }
  return recipients;
}
