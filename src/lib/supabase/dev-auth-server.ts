import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { phonesMatch } from "@/lib/validation";

import type { Database } from "@/lib/supabase/database.types";
import { createAdminClient } from "@/lib/supabase/admin";

export function devEmailForPhone(phone: string): string {
  return `dev+${phone.replace(/\D/g, "")}@giveblood.local`;
}

export function devPassword(): string {
  return process.env.DEV_AUTH_PASSWORD ?? "giveblood-dev-only";
}

export async function findAuthUserIdByPhone(
  admin: ReturnType<typeof createAdminClient>,
  phone: string,
): Promise<string | null> {
  let page = 1;
  const perPage = 200;
  const email = devEmailForPhone(phone);

  while (true) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
    if (error) throw error;

    const match = data.users.find(
      (user) =>
        (user.phone && phonesMatch(user.phone, phone)) || user.email === email,
    );
    if (match) return match.id;

    if (data.users.length < perPage) break;
    page += 1;
  }

  return null;
}

/** Create or reset the skip-OTP auth user. Avoid calling this on the happy sign-in path. */
export async function ensureDevAuthUser(
  admin: ReturnType<typeof createAdminClient>,
  phone: string,
  knownId?: string | null,
): Promise<{ email: string; id: string }> {
  const email = devEmailForPhone(phone);
  const password = devPassword();

  if (knownId) {
    const { error } = await admin.auth.admin.updateUserById(knownId, {
      email,
      password,
      email_confirm: true,
      phone_confirm: true,
    });
    if (!error) return { email, id: knownId };
  }

  const { data, error } = await admin.auth.admin.createUser({
    email,
    email_confirm: true,
    phone,
    phone_confirm: true,
    password,
  });

  if (!error && data.user) {
    return { email, id: data.user.id };
  }

  const existingId = await findAuthUserIdByPhone(admin, phone);
  if (!existingId) throw error ?? new Error("Failed to create auth user");

  const { error: updateError } = await admin.auth.admin.updateUserById(
    existingId,
    {
      email,
      password,
      email_confirm: true,
      phone_confirm: true,
    },
  );
  if (updateError) throw updateError;
  return { email, id: existingId };
}

export async function signInAndSetCookies(email: string): Promise<{
  response: NextResponse;
  userId: string | null;
}> {
  const cookieStore = await cookies();
  const response = NextResponse.json({ ok: true });

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
            response.cookies.set(name, value, options);
          });
        },
      },
    },
  );

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password: devPassword(),
  });

  if (error) throw error;
  return { response, userId: data.user?.id ?? null };
}
