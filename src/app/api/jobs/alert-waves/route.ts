import { NextResponse } from "next/server";

import { processDueAlertWaves } from "@/lib/alerts/wave-dispatch";

function isAuthorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return process.env.NODE_ENV !== "production";
  }
  const header = request.headers.get("authorization");
  const bearer = header?.startsWith("Bearer ") ? header.slice(7) : null;
  const query = new URL(request.url).searchParams.get("secret");
  return bearer === secret || query === secret;
}

export async function GET(request: Request) {
  return POST(request);
}

export async function POST(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "Invalid cron secret." } },
      { status: 401 },
    );
  }

  try {
    const results = await processDueAlertWaves();
    return NextResponse.json({ data: { processed: results.length, results } });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Wave job failed";
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message } },
      { status: 500 },
    );
  }
}
