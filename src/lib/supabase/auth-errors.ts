import { ApiError } from "@/lib/api/errors";
import { messages } from "@/lib/i18n/messages";

/** Map Supabase Auth / PostgREST errors to the ApiError shape used by auth UI. */
export function toAuthUiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;

  const code =
    error && typeof error === "object" && "code" in error
      ? String((error as { code: unknown }).code)
      : "";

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
    code === "EMAIL_NOT_CONFIRMED" ||
    code === "email_not_confirmed" ||
    lower.includes("email not confirmed")
  ) {
    return new ApiError(403, {
      code: "EMAIL_NOT_CONFIRMED",
      message: messages.auth.emailNotConfirmed,
    });
  }

  if (
    lower.includes("expired") ||
    lower.includes("otp_expired") ||
    lower.includes("token has expired") ||
    lower.includes("token is expired")
  ) {
    return new ApiError(400, {
      code: "OTP_EXPIRED",
      message: messages.auth.verifyEmailExpired,
    });
  }

  if (
    lower.includes("invalid login") ||
    lower.includes("invalid credentials")
  ) {
    return new ApiError(401, {
      code: "UNAUTHENTICATED",
      message: messages.auth.invalidCredentials,
    });
  }

  if (
    lower.includes("already registered") ||
    lower.includes("already been registered") ||
    lower.includes("user already exists")
  ) {
    return new ApiError(409, {
      code: "CONFLICT",
      message: messages.auth.duplicateEmail,
      details: { email: [messages.auth.duplicateEmail] },
    });
  }

  if (
    lower.includes("duplicate") ||
    lower.includes("unique constraint") ||
    (lower.includes("already") && lower.includes("phone"))
  ) {
    return new ApiError(409, {
      code: "CONFLICT",
      message: messages.auth.duplicatePhone,
      details: { phone: [messages.auth.duplicatePhone] },
    });
  }

  if (
    status === 429 ||
    lower.includes("rate limit") ||
    lower.includes("too many requests")
  ) {
    return new ApiError(429, {
      code: "RATE_LIMITED",
      message: messages.auth.rateLimited,
      details: { retry_after: ["60"] },
    });
  }

  if (
    lower.includes("invalid") ||
    lower.includes("otp_invalid") ||
    lower.includes("token")
  ) {
    return new ApiError(400, {
      code: "OTP_INVALID",
      message: messages.auth.verifyEmailInvalid,
    });
  }

  if (
    message === "{}" ||
    message === "[object Object]" ||
    lower.includes("error sending confirmation email")
  ) {
    return new ApiError(status >= 400 ? status : 500, {
      code: "SERVER_ERROR",
      message: messages.auth.emailSendFailed,
    });
  }

  return new ApiError(status >= 400 ? status : 500, {
    code: "SERVER_ERROR",
    message: message || messages.errors.genericBody,
  });
}