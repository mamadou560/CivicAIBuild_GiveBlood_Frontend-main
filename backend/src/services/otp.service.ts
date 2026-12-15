import { env } from "../config/env.js";
import { pool } from "../db/pool.js";
import { AppError } from "../lib/errors.js";
import { findDonorByPhone } from "./donor.service.js";
import { toApiDonor } from "../utils/donor-mapper.js";
import { signToken } from "../lib/jwt.js";

const OTP_TTL_MS = 5 * 60 * 1000;
const OTP_VERIFY_ATTEMPTS = 3;
const OTP_SENDS_PER_MINUTE = 3;

/** In-memory OTP send timestamps (per phone). Use Redis in production. */
const sendTimestampsByPhone = new Map<string, number[]>();

function generateOtp(): string {
  if (env.DEV_OTP && env.DEV_OTP.length === 6) return env.DEV_OTP;
  return String(Math.floor(100000 + Math.random() * 900000));
}

function maskPhone(phone: string): string {
  return `${phone.slice(0, 8)}XXXX`;
}

async function sendSms(phone: string, message: string) {
  if (env.SMS_PROVIDER === "console" || env.NODE_ENV === "development") {
    console.log(`[SMS → ${phone}] ${message}`);
    return;
  }
  // Twilio integration placeholder
  console.log(`[SMS twilio → ${phone}] ${message}`);
}

export async function sendDonorOtp(phone: string) {
  const now = Date.now();
  const stamps = (sendTimestampsByPhone.get(phone) ?? []).filter((t) => now - t < 60_000);

  // Rate limiting disabled for testing
  // if (stamps.length >= OTP_SENDS_PER_MINUTE) {
  //   const retryAfter = Math.ceil((60_000 - (now - stamps[0]!)) / 1000);
  //   throw new AppError(429, "RATE_LIMITED", "Too many code requests", {
  //     retry_after: [String(retryAfter)],
  //   });
  // }

  stamps.push(now);
  sendTimestampsByPhone.set(phone, stamps);

  const code = generateOtp();
  const expiresAt = new Date(now + OTP_TTL_MS);

  const donor = await findDonorByPhone(phone);
  if (donor) {
    await pool.query(
      `UPDATE donors SET otp_code = ?, otp_expires_at = ?, otp_attempts_remaining = ? WHERE id = ?`,
      [code, expiresAt, OTP_VERIFY_ATTEMPTS, donor.id],
    );
  }

  await sendSms(phone, `Your GiveBlood verification code is ${code}. Valid for 5 minutes.`);

  if (env.NODE_ENV === "development") {
    console.log(`[OTP] ${phone} → ${code}`);
  }

  return {
    message: `OTP sent to ${maskPhone(phone)}`,
    expires_in: OTP_TTL_MS / 1000,
  };
}

export async function verifyDonorOtp(phone: string, otp: string) {
  const donor = await findDonorByPhone(phone);
  if (!donor) {
    throw new AppError(401, "UNAUTHENTICATED", "No account found for this phone");
  }

  if (!donor.otp_code || !donor.otp_expires_at) {
    throw new AppError(401, "OTP_EXPIRED", "That code expired");
  }

  const now = Date.now();
  if (now > new Date(donor.otp_expires_at).getTime()) {
    throw new AppError(401, "OTP_EXPIRED", "That code expired");
  }

  const attempts = donor.otp_attempts_remaining ?? OTP_VERIFY_ATTEMPTS;
  // Rate limiting disabled for testing
  // if (attempts <= 0) {
  //   throw new AppError(429, "RATE_LIMITED", "Too many attempts", {
  //     retry_after: ["60"],
  //   });
  // }

  if (otp !== donor.otp_code) {
    const remaining = attempts - 1;
    await pool.query("UPDATE donors SET otp_attempts_remaining = ? WHERE id = ?", [
      remaining,
      donor.id,
    ]);
    throw new AppError(401, "OTP_INVALID", "Invalid code", {
      attempts_remaining: [String(remaining)],
    });
  }

  await pool.query(
    "UPDATE donors SET otp_code = NULL, otp_expires_at = NULL, otp_attempts_remaining = NULL WHERE id = ?",
    [donor.id],
  );

  const token = signToken({ sub: donor.id, type: "donor" });
  const refreshed = await findDonorByPhone(phone);
  if (!refreshed) throw new AppError(500, "SERVER_ERROR", "Donor lookup failed");

  return { token, donor: toApiDonor(refreshed) };
}
