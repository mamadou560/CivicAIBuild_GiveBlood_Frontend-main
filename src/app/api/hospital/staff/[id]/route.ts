import { createAdminClient } from "@/lib/supabase/admin";
import { getActiveStaffFromCookies } from "@/lib/supabase/staff-server";
import {
  jsonError,
  parseBody,
  updateStaffAccount,
  updateStaffSchema,
} from "@/lib/server/staff-accounts";

/** Hospital admin: change a colleague's role or active status. */
export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const caller = await getActiveStaffFromCookies();
  if (!caller) {
    return jsonError(401, "UNAUTHENTICATED", "Sign in as hospital staff to continue.");
  }
  if (caller.role !== "admin") {
    return jsonError(403, "FORBIDDEN", "Only a hospital admin can change staff accounts.");
  }

  const { id } = await context.params;
  const staffId = Number(id);
  if (!Number.isInteger(staffId) || staffId <= 0) {
    return jsonError(404, "NOT_FOUND", "Staff member not found.");
  }

  const parsed = await parseBody(request, updateStaffSchema);
  if ("response" in parsed) return parsed.response;

  return updateStaffAccount(createAdminClient(), staffId, parsed.data, {
    scopeHospitalId: caller.hospitalId,
    callerStaffId: caller.staffId,
  });
}
