import { SKIP_OTP_ENABLED } from "@/lib/auth/skip-otp";

export async function devPhoneLogin(phone: string): Promise<void> {
  const res = await fetch("/api/auth/phone-login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ phone }),
  });

  const body = (await res.json().catch(() => null)) as {
    error?: string;
    message?: string;
  } | null;

  // Only treat the intentional API payload as "not registered".
  // A Next.js HTML/page 404 must not send users to complete-registration.
  if (
    res.status === 404 &&
    (body?.error === "not_registered" ||
      body?.message === "Complete registration first.")
  ) {
    throw new Error("NOT_REGISTERED");
  }

  if (!res.ok) {
    throw new Error(body?.error ?? "Login failed");
  }
}

export interface DevRegisterPayload {
  name: string;
  phone: string;
  blood_type: string;
  age: number;
  gender: "male" | "female";
  city: string;
  latitude?: number | null;
  longitude?: number | null;
  notification_pref: "sms" | "whatsapp" | "both" | "email";
}

export async function devPhoneRegister(payload: DevRegisterPayload): Promise<void> {
  const res = await fetch("/api/auth/phone-register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (res.status === 409) {
    throw new Error("CONFLICT");
  }

  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? "Registration failed");
  }
}

export { SKIP_OTP_ENABLED };
