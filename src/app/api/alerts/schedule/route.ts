import { NextResponse } from "next/server";

import { scheduleAlertWaves } from "@/lib/alerts/wave-dispatch";
import { createStaffServerClient } from "@/lib/supabase/staff-server";

export async function POST(request: Request) {
  const staffSb = await createStaffServerClient();
  const { data: userData, error: userError } = await staffSb.auth.getUser();
  if (userError || !userData.user) {
    return NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "Sign in as hospital staff." } },
      { status: 401 },
    );
  }

  let body: { requestId?: number };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: { code: "VALIDATION_FAILED", message: "Invalid JSON." } },
      { status: 400 },
    );
  }

  const requestId = Number(body.requestId);
  if (!Number.isInteger(requestId) || requestId <= 0) {
    return NextResponse.json(
      { error: { code: "VALIDATION_FAILED", message: "requestId is required." } },
      { status: 400 },
    );
  }

  const { data: owned, error: ownedError } = await staffSb
    .from("blood_requests")
    .select("id")
    .eq("id", requestId)
    .maybeSingle();

  if (ownedError) {
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: ownedError.message } },
      { status: 500 },
    );
  }
  if (!owned) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "Blood Request not found." } },
      { status: 404 },
    );
  }

  try {
    const result = await scheduleAlertWaves(requestId);
    return NextResponse.json({ data: result });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to schedule alerts";
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message } },
      { status: 500 },
    );
  }
}
