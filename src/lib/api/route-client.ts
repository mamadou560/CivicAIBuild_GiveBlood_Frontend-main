import { ApiError } from "@/lib/api/errors";

const KNOWN_CODES = [
  "VALIDATION_FAILED",
  "CONFLICT",
  "FORBIDDEN",
  "UNAUTHENTICATED",
  "NOT_FOUND",
] as const;
type KnownCode = (typeof KNOWN_CODES)[number];

/** Calls one of our own JSON route handlers; throws ApiError on failure. */
export async function callRoute<T>(
  url: string,
  method: "POST" | "PATCH",
  body: unknown,
): Promise<T> {
  const response = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
  });

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    /* non-JSON */
  }

  if (!response.ok) {
    const envelope = payload as {
      error?: { code?: string; message?: string; details?: Record<string, string[]> };
    } | null;
    const code = envelope?.error?.code;
    throw new ApiError(response.status, {
      code: KNOWN_CODES.includes(code as KnownCode) ? (code as KnownCode) : "SERVER_ERROR",
      message: envelope?.error?.message ?? "Request failed",
      details: envelope?.error?.details,
    });
  }

  return (payload as { data: T }).data;
}
