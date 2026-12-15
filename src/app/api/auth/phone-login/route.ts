import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    { error: "Phone OTP is disabled. Sign in with email." },
    { status: 410 },
  );
}
