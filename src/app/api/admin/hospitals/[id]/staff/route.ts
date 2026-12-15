import { createAdminClient } from "@/lib/supabase/admin";
import { getActiveAdminFromCookies } from "@/lib/supabase/admin-server";
import {
  createStaffAccount,
  createStaffSchema,
  jsonError,
  parseBody,
} from "@/lib/server/staff-accounts";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const caller = await getActiveAdminFromCookies();
  if (!caller) {
    return jsonError(401, "UNAUTHENTICATED", "Sign in as an admin to continue.");
  }
  if (caller.role !== "super_admin") {
    return jsonError(403, "FORBIDDEN", "Only a super admin can create staff.");
  }

  const { id } = await context.params;
  const hospitalId = Number(id);
  if (!Number.isInteger(hospitalId) || hospitalId <= 0) {
    return jsonError(404, "NOT_FOUND", "Hospital not found.");
  }

  const parsed = await parseBody(request, createStaffSchema);
  if ("response" in parsed) return parsed.response;

  return createStaffAccount(createAdminClient(), hospitalId, parsed.data);
}
