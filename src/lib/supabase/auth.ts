import type { AuthChangeEvent, Session, Subscription } from "@supabase/supabase-js";

import { createClient } from "@/lib/supabase/client";

export async function sendDonorOtp(phone: string) {
  const supabase = createClient();
  const { error } = await supabase.auth.signInWithOtp({
    phone,
    options: { shouldCreateUser: true },
  });
  if (error) throw error;
}

export async function verifyDonorOtp(phone: string, token: string) {
  const supabase = createClient();
  const { data, error } = await supabase.auth.verifyOtp({
    phone,
    token,
    type: "sms",
  });
  if (error) throw error;
  return data.session;
}

export async function signOutDonor() {
  const supabase = createClient();
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

/** Sends OTP to the new number; call before verifyPhoneChangeOtp. */
export async function requestPhoneChange(newPhone: string) {
  const supabase = createClient();
  const { error } = await supabase.auth.updateUser({ phone: newPhone });
  if (error) throw error;
}

export async function verifyPhoneChangeOtp(newPhone: string, token: string) {
  const supabase = createClient();
  const { data, error } = await supabase.auth.verifyOtp({
    phone: newPhone,
    token,
    type: "phone_change",
  });
  if (error) throw error;
  return data.session;
}

export async function getSession(): Promise<Session | null> {
  const supabase = createClient();
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  return data.session;
}

export function onAuthStateChange(
  callback: (event: AuthChangeEvent, session: Session | null) => void,
): Subscription {
  const supabase = createClient();
  const { data } = supabase.auth.onAuthStateChange(callback);
  return data.subscription;
}
