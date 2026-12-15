import type { Session } from "@supabase/supabase-js";

import { createAdminPortalClient } from "@/lib/supabase/admin-client";

export interface AdminProfile {
  id: number;
  name: string;
  email: string;
  role: "super_admin" | "moh_viewer";
  is_active: boolean;
}

type AdminRow = {
  id: number;
  name: string;
  email: string;
  role: "super_admin" | "moh_viewer";
  is_active: boolean;
};

function mapAdminRow(row: AdminRow): AdminProfile {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    is_active: row.is_active,
  };
}

export async function getAdminSession(): Promise<Session | null> {
  const supabase = createAdminPortalClient();
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  return data.session;
}

export function onAdminAuthStateChange(
  callback: (event: string, session: Session | null) => void,
) {
  const supabase = createAdminPortalClient();
  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange((event, session) => {
    callback(event, session);
  });
  return subscription;
}

export async function fetchAdminForUser(
  userId: string,
): Promise<AdminProfile | null> {
  const supabase = createAdminPortalClient();
  const { data, error } = await supabase
    .from("admins")
    .select("id, name, email, role, is_active")
    .eq("auth_user_id", userId)
    .eq("is_active", true)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;
  return mapAdminRow(data);
}

export async function bootstrapAdminFromSession(
  session: Session,
): Promise<AdminProfile | null> {
  return fetchAdminForUser(session.user.id);
}

export async function signInAdminWithPassword(
  email: string,
  password: string,
): Promise<AdminProfile> {
  const supabase = createAdminPortalClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });

  if (error) {
    const err = new Error(error.message) as Error & { code?: string };
    err.code = error.code;
    throw err;
  }

  if (!data.session?.user) {
    throw new Error("No session after admin login");
  }

  const profile = await fetchAdminForUser(data.session.user.id);
  if (!profile) {
    await supabase.auth.signOut();
    throw new Error("ADMIN_PROFILE_MISSING");
  }

  return profile;
}

export async function signOutAdmin(): Promise<void> {
  const supabase = createAdminPortalClient();
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}
