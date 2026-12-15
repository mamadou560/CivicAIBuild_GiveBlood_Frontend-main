
import { NextResponse } from "next/server";
import { z } from "zod";

import type { createAdminClient } from "@/lib/supabase/admin";

type ServiceClient = ReturnType<typeof createAdminClient>;

const PHONE_RE = /^\+220\d{7}$/;

/** Effectively permanent; Supabase needs a duration, not a flag. */
const BAN_DURATION = "876000h";

export const createStaffSchema = z.object({
  name: z.string().trim().min(1),
  email: z.string().trim().email(),
  password: z.string().min(8),
  phone: z.string().regex(PHONE_RE),
  role: z.enum(["admin", "staff"]),
});

export const updateStaffSchema = z
  .object({
    role: z.enum(["admin", "staff"]).optional(),
    is_active: z.boolean().optional(),
  })
  .refine((value) => value.role !== undefined || value.is_active !== undefined, {
    message: "Nothing to update.",
  });

export type CreateStaffInput = z.infer<typeof createStaffSchema>;
export type UpdateStaffInput = z.infer<typeof updateStaffSchema>;

export const STAFF_COLUMNS =
  "id, hospital_id, name, email, phone, role, is_active" as const;

export function jsonError(
  status: number,
  code: string,
  message: string,
  details?: Record<string, string[]>,
) {
  return NextResponse.json({ error: { code, message, details } }, { status });
}

/** Parse a JSON body with a zod schema; returns a 400 response on failure. */
export async function parseBody<T>(
  request: Request,
  schema: z.ZodType<T>,
): Promise<{ data: T } | { response: NextResponse }> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return { response: jsonError(400, "VALIDATION_FAILED", "Invalid JSON.") };
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const details: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) {
      const field = String(issue.path[0] ?? "root");
      details[field] = [...(details[field] ?? []), issue.message];
    }
    return {
      response: jsonError(400, "VALIDATION_FAILED", "Check the form and try again.", details),
    };
  }
  return { data: parsed.data };
}

const DUPLICATE_EMAIL = "A staff account with this email already exists.";

/** Creates the login and the staff profile; rolls the login back on failure. */
export async function createStaffAccount(
  service: ServiceClient,
  hospitalId: number,
  body: CreateStaffInput,
): Promise<NextResponse> {
  const email = body.email.toLowerCase();

  const { data: hospital, error: hospitalError } = await service
    .from("hospitals")
    .select("id")
    .eq("id", hospitalId)
    .maybeSingle();
  if (hospitalError) return jsonError(500, "SERVER_ERROR", hospitalError.message);
  if (!hospital) return jsonError(404, "NOT_FOUND", "Hospital not found.");

  const { data: existing, error: existingError } = await service
    .from("hospital_staff")
    .select("id")
    .eq("email", email)
    .maybeSingle();
  if (existingError) return jsonError(500, "SERVER_ERROR", existingError.message);
  if (existing) {
    return jsonError(409, "CONFLICT", DUPLICATE_EMAIL, { email: [DUPLICATE_EMAIL] });
  }

  const { data: created, error: createUserError } =
    await service.auth.admin.createUser({
      email,
      password: body.password,
      email_confirm: true,
    });

  if (createUserError || !created.user) {
    const duplicate =
      createUserError?.message?.toLowerCase().includes("already") ||
      createUserError?.code === "email_exists";
    if (duplicate) {
      return jsonError(409, "CONFLICT", DUPLICATE_EMAIL, { email: [DUPLICATE_EMAIL] });
    }
    return jsonError(
      500,
      "SERVER_ERROR",
      createUserError?.message ?? "Failed to create staff login.",
    );
  }

  const { data: staff, error: insertError } = await service
    .from("hospital_staff")
    .insert({
      auth_user_id: created.user.id,
      hospital_id: hospitalId,
      name: body.name,
      email,
      phone: body.phone,
      role: body.role,
      is_active: true,
    })
    .select(STAFF_COLUMNS)
    .single();

  if (insertError || !staff) {
    await service.auth.admin.deleteUser(created.user.id);
    if (insertError?.code === "23505") {
      return jsonError(409, "CONFLICT", DUPLICATE_EMAIL, { email: [DUPLICATE_EMAIL] });
    }
    return jsonError(
      500,
      "SERVER_ERROR",
      insertError?.message ?? "Failed to create staff profile.",
    );
  }

  return NextResponse.json({ data: staff }, { status: 201 });
}

/**
 * Changes role and/or active status. Deactivating also bans the login so an
 * existing session cannot keep working; reactivating lifts the ban.
 * `scopeHospitalId` limits the change to one hospital (hospital admins).
 */
export async function updateStaffAccount(
  service: ServiceClient,
  staffId: number,
  patch: UpdateStaffInput,
  options: { scopeHospitalId?: number; callerStaffId?: number } = {},
): Promise<NextResponse> {
  if (options.callerStaffId === staffId) {
    return jsonError(403, "FORBIDDEN", "You can't change your own account here.");
  }

  let query = service
    .from("hospital_staff")
    .select("id, hospital_id, auth_user_id, is_active")
    .eq("id", staffId);
  if (options.scopeHospitalId != null) {
    query = query.eq("hospital_id", options.scopeHospitalId);
  }
  const { data: target, error: targetError } = await query.maybeSingle();
  if (targetError) return jsonError(500, "SERVER_ERROR", targetError.message);
  if (!target) return jsonError(404, "NOT_FOUND", "Staff member not found.");

  const update: { role?: "admin" | "staff"; is_active?: boolean } = {};
  if (patch.role !== undefined) update.role = patch.role;
  if (patch.is_active !== undefined) update.is_active = patch.is_active;

  const { data: staff, error: updateError } = await service
    .from("hospital_staff")
    .update(update)
    .eq("id", staffId)
    .select(STAFF_COLUMNS)
    .single();
  if (updateError || !staff) {
    return jsonError(500, "SERVER_ERROR", updateError?.message ?? "Update failed.");
  }

  if (patch.is_active !== undefined && target.auth_user_id) {
    const { error: banError } = await service.auth.admin.updateUserById(
      target.auth_user_id,
      { ban_duration: patch.is_active ? "none" : BAN_DURATION },
    );
    if (banError) {
      // Profile is already updated (RLS blocks inactive staff); report it.
      return jsonError(
        500,
        "SERVER_ERROR",
        `Status saved, but the login could not be ${patch.is_active ? "unblocked" : "blocked"}: ${banError.message}`,
      );
    }
  }

  return NextResponse.json({ data: staff });
}
