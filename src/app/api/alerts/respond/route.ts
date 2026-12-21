import { NextResponse } from "next/server";

import { ReplyError, recordEmailReply } from "@/lib/alerts/email-reply";
import { isReplyAction, verifyReplyToken } from "@/lib/alerts/response-link";

/**
 * Records a donor's answer from the one-tap links in an alert email.
 * The signed token stands in for a session; it only answers that donor's alert.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return error(400, "VALIDATION_FAILED", "Invalid request body.");
  }

  const { t, a } = (body ?? {}) as { t?: unknown; a?: unknown };
  if (typeof t !== "string" || !isReplyAction(a)) {
    return error(400, "VALIDATION_FAILED", "Invalid request body.");
  }

  const verified = verifyReplyToken(t);
  if (!verified.ok) {
    return error(
      410,
      verified.reason === "expired" ? "LINK_EXPIRED" : "LINK_INVALID",
      "This link is no longer valid.",
    );
  }

  try {
    const context = await recordEmailReply(verified.token, a);
    return NextResponse.json({ data: context });
  } catch (err) {
    if (err instanceof ReplyError) {
      const status =
        err.code === "NOT_FOUND"
          ? 404
          : err.code === "SERVER_ERROR"
            ? 500
            : 409;
      return error(
        status,
        err.code,
        err.code === "SERVER_ERROR" ? "Something went wrong." : err.code,
      );
    }
    return error(500, "SERVER_ERROR", "Something went wrong.");
  }
}

function error(status: number, code: string, message: string) {
  return NextResponse.json({ error: { code, message } }, { status });
}
