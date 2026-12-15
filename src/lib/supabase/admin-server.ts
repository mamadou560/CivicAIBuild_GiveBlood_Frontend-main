import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import type { Database } from "@/lib/supabase/database.types";

/** Server client that reads the admin portal cookie jar. */
export async function createAdminPortalServerClient() {
  const cookieStore = await cookies();

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieOptions: { name: "sb-giveblood-admin" },
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            /* set from Server Component — proxy handles refresh */
          }
        },
      },
    },
  );
}

export async function getActiveAdminFromCookies(): Promise<{
  userId: string;
  role: "super_admin" | "moh_viewer";
} | null> {
  const supabase = await createAdminPortalServerClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;

  const { data: admin, error: adminError } = await supabase
    .from("admins")
    .select("role, is_active")
    .eq("auth_user_id", data.user.id)
    .eq("is_active", true)
    .maybeSingle();

  if (adminError || !admin) return null;
  return { userId: data.user.id, role: admin.role };
}
