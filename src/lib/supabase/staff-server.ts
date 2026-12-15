import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import type { Database } from "@/lib/supabase/database.types";

/** Server client that reads the hospital staff cookie jar. */
export async function createStaffServerClient() {
  const cookieStore = await cookies();

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieOptions: { name: "sb-giveblood-staff" },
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

export interface ActiveStaffCaller {
  userId: string;
  staffId: number;
  hospitalId: number;
  role: "admin" | "staff";
}

/** The signed-in, active hospital staff member, or null. */
export async function getActiveStaffFromCookies(): Promise<ActiveStaffCaller | null> {
  const supabase = await createStaffServerClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;

  const { data: staff, error: staffError } = await supabase
    .from("hospital_staff")
    .select("id, hospital_id, role, is_active")
    .eq("auth_user_id", data.user.id)
    .eq("is_active", true)
    .maybeSingle();

  if (staffError || !staff) return null;
  return {
    userId: data.user.id,
    staffId: staff.id,
    hospitalId: staff.hospital_id,
    role: staff.role,
  };
}
