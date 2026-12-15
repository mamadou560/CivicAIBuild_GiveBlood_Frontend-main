import { z } from "zod";

import { BLOOD_TYPES } from "@/lib/constants/blood-types";
import { CITY_NAMES } from "@/lib/constants/cities";

export const PHONE_PATTERN = /^\+220\d{7}$/;
export const PHONE_LOCAL_PATTERN = /^\d{7}$/;

/** Digits only — `+2207654321` and `2207654321` both become `2207654321`. */
export function normalizePhoneDigits(phone: string): string {
  return phone.replace(/\D/g, "");
}

export function phonesMatch(a: string, b: string): boolean {
  return normalizePhoneDigits(a) === normalizePhoneDigits(b);
}

export const phone = z
  .string()
  .regex(PHONE_PATTERN, "Enter a valid Gambian number (+220 followed by 7 digits).");

export const age = z.coerce
  .number({ message: "Enter your age." })
  .int("Age must be a whole number.")
  .min(18, "You must be at least 18 to donate.")
  .max(65, "Donors must be 65 or younger.");

export const bloodTypeWithUnknown = z.enum([...BLOOD_TYPES, "unknown"]);

export const gender = z.enum(["male", "female"]);

export const notificationPref = z.enum(["sms", "whatsapp", "both", "email"]);

export const cityName = z
  .string()
  .refine((v) => CITY_NAMES.includes(v), "Select a city from the list.");

export const email = z
  .string()
  .trim()
  .toLowerCase()
  .email("Enter a valid email address.");

export const password = z
  .string()
  .min(8, "Use at least 8 characters.")
  .max(72, "Password is too long.");
