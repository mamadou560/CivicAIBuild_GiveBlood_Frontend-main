import { NextResponse } from "next/server";

import { createAdminClient, isSkipOtpEnabled } from "@/lib/supabase/admin";
import {
  ensureDevAuthUser,
  findAuthUserIdByPhone,
  signInAndSetCookies,
} from "@/lib/supabase/dev-auth-server";

const PHONE_RE = /^\+220\d{7}$/;

export async function POST(request: Request) {
  if (!isSkipOtpEnabled()) {
    return NextResponse.json({ error: "OTP required" }, { status: 403 });
  }

  let body: { phone?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const phone = body.phone?.trim();
  if (!phone || !PHONE_RE.test(phone)) {
    return NextResponse.json({ error: "Invalid phone" }, { status: 400 });
  }

  try {
    const admin = createAdminClient();

    const { data: donorRow, error: donorError } = await admin
      .from("donors")
      .select("id, auth_user_id")
      .eq("phone", phone)
      .eq("is_active", true)
      .maybeSingle();

    if (donorError) throw donorError;
    if (!donorRow) {
      return NextResponse.json(
        { error: "not_registered", message: "Complete registration first." },
        { status: 404 },
      );
    }

    const email = await ensureDevAuthUser(admin, phone);
    const authUserId = await findAuthUserIdByPhone(admin, phone);

    if (authUserId && donorRow.auth_user_id !== authUserId) {
      const { error: linkError } = await admin
        .from("donors")
        .update({ auth_user_id: authUserId })
        .eq("id", donorRow.id);

      if (linkError) throw linkError;
    }

    return signInAndSetCookies(email);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Login failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
