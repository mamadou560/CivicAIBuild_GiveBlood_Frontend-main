import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    { error: "Phone OTP is disabled. Register with email." },
    { status: 410 },
  );
}
