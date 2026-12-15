import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const AUTH_REFRESH_MS = 2500;

function hasDonorAuthCookie(request: NextRequest): boolean {
  return request.cookies.getAll().some((cookie) => {
    if (cookie.name.includes("giveblood-staff")) return false;
    if (cookie.name.includes("giveblood-admin")) return false;
    return (
      cookie.name.includes("-auth-token") || cookie.name.startsWith("sb-")
    );
  });
}

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("SUPABASE_AUTH_TIMEOUT")), ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function updateSession(request: NextRequest) {
  const passThrough = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return passThrough;

  // Hospital pages share this proxy matcher but use a different cookie jar.
  // Skip-OTP already set cookies in the login route — don't block the
  // dashboard on a 1–3s Auth round-trip.
  if (
    process.env.SKIP_OTP === "true" ||
    !hasDonorAuthCookie(request)
  ) {
    return passThrough;
  }

  let supabaseResponse = passThrough;

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value),
        );
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options),
        );
      },
    },
  });

  try {
    await withTimeout(supabase.auth.getUser(), AUTH_REFRESH_MS);
  } catch {
    return supabaseResponse;
  }

  return supabaseResponse;
}
