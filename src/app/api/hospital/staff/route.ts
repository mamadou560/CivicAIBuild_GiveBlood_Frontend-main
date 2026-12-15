import { createAdminClient } from "@/lib/supabase/admin";
import { getActiveStaffFromCookies } from "@/lib/supabase/staff-server";
import {
  createStaffAccount,
  createStaffSchema,
  jsonError,
  parseBody,
} from "@/lib/server/staff-accounts";

/** Hospital admin: add a staff account to their own hospital. */
export async function POST(request: Request) {
  const caller = await getActiveStaffFromCookies();
  if (!caller) {
    return jsonError(401, "UNAUTHENTICATED", "Sign in as hospital staff to continue.");
  }
  if (caller.role !== "admin") {
    return jsonError(403, "FORBIDDEN", "Only a hospital admin can add staff.");
  }

  const parsed = await parseBody(request, createStaffSchema);
  if ("response" in parsed) return parsed.response;

  return createStaffAccount(createAdminClient(), caller.hospitalId, parsed.data);
}
