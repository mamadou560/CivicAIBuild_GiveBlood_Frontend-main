import { type EmailOtpType } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";

function requestOrigin(request: Request): string {
  const url = new URL(request.url);
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");
  if (process.env.NODE_ENV === "production" && siteUrl) return siteUrl;
  return url.origin;
}

function verifyEmailUrl(
  origin: string,
  params: Record<string, string>,
): URL {
  const url = new URL("/verify-email", origin);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }
  return url;
}

function isExpiredMessage(message: string): boolean {
  const lower = message.toLowerCase();
  return lower.includes("expir") || lower.includes("otp_expired");
}

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const origin = requestOrigin(request);
  const searchParams = requestUrl.searchParams;
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type");
  const authError = searchParams.get("error");
  const errorDescription = searchParams.get("error_description") ?? "";

  if (authError) {
    const kind = isExpiredMessage(`${authError} ${errorDescription}`)
      ? "expired"
      : "invalid";
    return NextResponse.redirect(verifyEmailUrl(origin, { error: kind }));
  }

  const supabase = await createClient();

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      const kind = isExpiredMessage(error.message) ? "expired" : "invalid";
      return NextResponse.redirect(verifyEmailUrl(origin, { error: kind }));
    }
    return NextResponse.redirect(
      verifyEmailUrl(origin, { status: "verified" }),
    );
  }

  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({
      type: type as EmailOtpType,
      token_hash: tokenHash,
    });
    if (error) {
      const kind = isExpiredMessage(error.message) ? "expired" : "invalid";
      return NextResponse.redirect(verifyEmailUrl(origin, { error: kind }));
    }
    return NextResponse.redirect(
      verifyEmailUrl(origin, { status: "verified" }),
    );
  }

  // Implicit email links put tokens in the URL hash, which the server cannot
  // read. Hand off to the client page.
  return NextResponse.redirect(new URL("/auth/confirm", origin));
}