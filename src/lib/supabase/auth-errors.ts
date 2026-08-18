import { ApiError } from "@/lib/api/errors";
import { messages } from "@/lib/i18n/messages";

/** Map Supabase Auth / PostgREST errors to the ApiError shape used by OtpStep. */
export function toAuthUiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;

  const message =
    error && typeof error === "object" && "message" in error
      ? String((error as { message: unknown }).message)
      : messages.errors.genericBody;

  const status =
    error && typeof error === "object" && "status" in error
      ? Number((error as { status: unknown }).status)
      : 400;

  const lower = message.toLowerCase();

  if (
    lower.includes("expired") ||
    lower.includes("otp_expired") ||
    lower.includes("token has expired")
  ) {
    return new ApiError(400, {
      code: "OTP_EXPIRED",
      message: messages.auth.otpExpired,
    });
  }

  if (
    lower.includes("invalid") ||
    lower.includes("otp_invalid") ||
    lower.includes("verification code")
  ) {
    return new ApiError(400, {
      code: "OTP_INVALID",
      message: messages.auth.otpInvalid,
    });
  }

  if (
    status === 429 ||
    lower.includes("rate limit") ||
    lower.includes("too many requests") ||
    lower.includes("over sms send rate limit")
  ) {
    return new ApiError(429, {
      code: "RATE_LIMITED",
      message: messages.auth.rateLimited,
      details: { retry_after: ["60"] },
    });
  }

  if (lower.includes("duplicate") || lower.includes("already registered")) {
    return new ApiError(409, {
      code: "CONFLICT",
      message: messages.auth.duplicatePhone,
      details: { phone: [messages.auth.duplicatePhone] },
    });
  }

  return new ApiError(status >= 400 ? status : 500, {
    code: "SERVER_ERROR",
    message: message || messages.errors.genericBody,
  });
}
