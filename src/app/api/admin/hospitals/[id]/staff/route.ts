import { NextResponse } from "next/server";
import { z } from "zod";

import { createAdminClient } from "@/lib/supabase/admin";
import { getActiveAdminFromCookies } from "@/lib/supabase/admin-server";

const PHONE_RE = /^\+220\d{7}$/;

const bodySchema = z.object({
  name: z.string().trim().min(1),
  email: z.string().trim().email(),
  password: z.string().min(8),
  phone: z.string().regex(PHONE_RE),
  role: z.enum(["admin", "staff"]),
});

function jsonError(
  status: number,
  code: string,
  message: string,
  details?: Record<string, string[]>,
) {
  return NextResponse.json(
    { error: { code, message, details } },
    { status },
  );
}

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

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return jsonError(400, "VALIDATION_FAILED", "Invalid JSON.");
  }

  const parsed = bodySchema.safeParse(raw);
  if (!parsed.success) {
    const details: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) {
      const field = String(issue.path[0] ?? "root");
      details[field] = [...(details[field] ?? []), issue.message];
    }
    return jsonError(400, "VALIDATION_FAILED", "Check the form and try again.", details);
  }

  const body = parsed.data;
  const email = body.email.toLowerCase();
  const service = createAdminClient();

  const { data: hospital, error: hospitalError } = await service
    .from("hospitals")
    .select("id")
    .eq("id", hospitalId)
    .maybeSingle();

  if (hospitalError) {
    return jsonError(500, "SERVER_ERROR", hospitalError.message);
  }
  if (!hospital) {
    return jsonError(404, "NOT_FOUND", "Hospital not found.");
  }

  const { data: existingStaff, error: existingError } = await service
    .from("hospital_staff")
    .select("id")
    .eq("email", email)
    .maybeSingle();

  if (existingError) {
    return jsonError(500, "SERVER_ERROR", existingError.message);
  }
  if (existingStaff) {
    return jsonError(409, "CONFLICT", "A staff account with this email already exists.", {
      email: ["A staff account with this email already exists."],
    });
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
      return jsonError(409, "CONFLICT", "A staff account with this email already exists.", {
        email: ["A staff account with this email already exists."],
      });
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
    .select("id, hospital_id, name, email, phone, role, is_active")
    .single();

  if (insertError || !staff) {
    await service.auth.admin.deleteUser(created.user.id);
    if (insertError?.code === "23505") {
      return jsonError(409, "CONFLICT", "A staff account with this email already exists.", {
        email: ["A staff account with this email already exists."],
      });
    }
    return jsonError(
      500,
      "SERVER_ERROR",
      insertError?.message ?? "Failed to create staff profile.",
    );
  }

  return NextResponse.json({ data: staff }, { status: 201 });
}
