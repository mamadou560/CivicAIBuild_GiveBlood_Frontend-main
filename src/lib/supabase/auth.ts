import type { AuthChangeEvent, Session, Subscription } from "@supabase/supabase-js";

import { createClient } from "@/lib/supabase/client";

/**
 * Canonical origin for Supabase email links.
 * Browser: current origin in development (localhost / LAN); canonical site URL in production.
 * Server: NEXT_PUBLIC_SITE_URL, then Vercel URL, then localhost.
 */
export function appOrigin(): string {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");
  const vercelUrl = process.env.NEXT_PUBLIC_VERCEL_URL?.replace(/\/$/, "");
  const envOrigin =
    siteUrl || (vercelUrl ? `https://${vercelUrl}` : "") || "http://localhost:3000";

  if (typeof window === "undefined") return envOrigin;
  if (process.env.NODE_ENV === "production" && siteUrl) return siteUrl;
  return window.location.origin;
}

export function emailRedirectTo(): string {
  return `${appOrigin()}/auth/callback`;
}

export async function signUpDonorWithEmail(
  email: string,
  password: string,
  pending?: {
    name: string;
    phone: string;
    bloodType: string;
    age: number;
    gender: "male" | "female";
    city: string;
    latitude?: number | null;
    longitude?: number | null;
    notificationPref: "sms" | "whatsapp" | "both" | "email";
  },
) {
  const supabase = createClient();
  const normalizedEmail = email.trim().toLowerCase();
  const { data, error } = await supabase.auth.signUp({
    email: normalizedEmail,
    password,
    options: {
      emailRedirectTo: emailRedirectTo(),
      data: pending
        ? { pending_donor: { ...pending, email: normalizedEmail } }
        : undefined,
    },
  });
  if (error) throw error;
  // Supabase may return a user with empty identities when the email is taken.
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    const err = new Error("already registered") as Error & { code?: string };
    err.code = "CONFLICT";
    throw err;
  }
  return data;
}

/** Where password-reset links land: the callback exchanges the code, then opens /reset-password. */
export function passwordResetRedirectTo(): string {
  return `${appOrigin()}/auth/callback?next=/reset-password`;
}

/**
 * Email a password-reset link. Resolves the same way whether or not the email
 * is registered, so the form cannot be used to discover accounts.
 */
export async function sendDonorPasswordReset(email: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(
    email.trim().toLowerCase(),
    { redirectTo: passwordResetRedirectTo() },
  );
  if (error) throw error;
}

/** Set a new password for the signed-in (recovery) session. */
export async function updateDonorPassword(password: string): Promise<Session> {
  const supabase = createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw error;
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error("No session after password update");
  return data.session;
}

export async function signInDonorWithPassword(email: string, password: string) {
  const supabase = createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });
  if (error) throw error;
  if (!data.session?.user) {
    throw new Error("No session after sign-in");
  }
  if (!data.session.user.email_confirmed_at) {
    const err = new Error("Email not confirmed") as Error & { code?: string };
    err.code = "EMAIL_NOT_CONFIRMED";
    throw err;
  }
  return data.session;
}

export async function resendDonorVerificationEmail(email: string) {
  const supabase = createClient();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email: email.trim().toLowerCase(),
    options: { emailRedirectTo: emailRedirectTo() },
  });
  if (error) throw error;
}

/**
 * Confirm a sign-up with the one-time code printed in the verification email
 * (fallback for when the link is blocked, e.g. in a spam folder). Using either
 * the code or the link spends the same token.
 */
export async function verifyDonorEmailCode(email: string, code: string): Promise<Session> {
  const supabase = createClient();
  const { data, error } = await supabase.auth.verifyOtp({
    email: email.trim().toLowerCase(),
    token: code.replace(/\s+/g, ""),
    type: "email",
  });
  if (error) throw error;
  if (!data.session) throw new Error("No session after email verification");
  return data.session;
}

export async function signOutDonor() {
  const supabase = createClient();
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function getSession(): Promise<Session | null> {
  const supabase = createClient();
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  return data.session;
}

export function isEmailConfirmed(session: Session | null): boolean {
  return Boolean(session?.user.email_confirmed_at);
}

export function onAuthStateChange(
  callback: (event: AuthChangeEvent, session: Session | null) => void,
): Subscription {
  const supabase = createClient();
  const { data } = supabase.auth.onAuthStateChange(callback);
  return data.subscription;
}
