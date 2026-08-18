import { NextResponse } from "next/server";
import { z } from "zod";

import { createAdminClient, isSkipOtpEnabled } from "@/lib/supabase/admin";
import {
  ensureDevAuthUser,
  findAuthUserIdByPhone,
  signInAndSetCookies,
} from "@/lib/supabase/dev-auth-server";

const registerSchema = z.object({
  name: z.string().min(2).max(120),
  phone: z.string().regex(/^\+220\d{7}$/),
  blood_type: z.enum([
    "A+",
    "A-",
    "B+",
    "B-",
    "AB+",
    "AB-",
    "O+",
    "O-",
    "unknown",
  ]),
  age: z.number().int().min(18).max(65),
  gender: z.enum(["male", "female"]),
  city: z.string().min(1),
  latitude: z.number().nullable().optional(),
  longitude: z.number().nullable().optional(),
  notification_pref: z.enum(["sms", "whatsapp", "both"]),
});

export async function POST(request: Request) {
  if (!isSkipOtpEnabled()) {
    return NextResponse.json({ error: "OTP required" }, { status: 403 });
  }

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = registerSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 422 });
  }

  const input = parsed.data;

  try {
    const admin = createAdminClient();

    const { data: existingDonor } = await admin
      .from("donors")
      .select("id")
      .eq("phone", input.phone)
      .maybeSingle();

    if (existingDonor) {
      return NextResponse.json(
        { error: "conflict", message: "Phone already registered" },
        { status: 409 },
      );
    }

    const { data: bloodType, error: btError } = await admin
      .from("blood_types")
      .select("id")
      .eq("code", input.blood_type)
      .single();

    if (btError) throw btError;

    // Reuse orphaned skip-OTP auth users (same phone/email) instead of
    // failing with "A user with this email address has already been registered".
    const email = await ensureDevAuthUser(admin, input.phone);
    const authUserId = await findAuthUserIdByPhone(admin, input.phone);
    if (!authUserId) {
      throw new Error("Failed to create auth user");
    }

    const { error: donorError } = await admin.from("donors").insert({
      auth_user_id: authUserId,
      name: input.name.trim(),
      phone: input.phone,
      blood_type_id: bloodType.id,
      age: input.age,
      gender: input.gender,
      city: input.city,
      latitude: input.latitude ?? null,
      longitude: input.longitude ?? null,
      notification_pref: input.notification_pref,
    });

    if (donorError) throw donorError;

    return signInAndSetCookies(email);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Registration failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
