import { createAdminClient } from "@/lib/supabase/admin";
import { getActiveAdminFromCookies } from "@/lib/supabase/admin-server";
import {
  jsonError,
  parseBody,
  updateStaffAccount,
  updateStaffSchema,
} from "@/lib/server/staff-accounts";

/** Super admin: change any staff member's role or active status. */
export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const caller = await getActiveAdminFromCookies();
  if (!caller) {
    return jsonError(401, "UNAUTHENTICATED", "Sign in as an admin to continue.");
  }
  if (caller.role !== "super_admin") {
    return jsonError(403, "FORBIDDEN", "Only a super admin can change staff accounts.");
  }

  const { id } = await context.params;
  const staffId = Number(id);
  if (!Number.isInteger(staffId) || staffId <= 0) {
    return jsonError(404, "NOT_FOUND", "Staff member not found.");
  }

  const parsed = await parseBody(request, updateStaffSchema);
  if ("response" in parsed) return parsed.response;

  return updateStaffAccount(createAdminClient(), staffId, parsed.data);
}
