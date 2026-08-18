export type ApiErrorCode =
  | "VALIDATION_FAILED"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "SERVER_ERROR"
  | "OTP_EXPIRED"
  | "OTP_INVALID";

export class AppError extends Error {
  constructor(
    public status: number,
    public code: ApiErrorCode,
    message: string,
    public details?: Record<string, string[]>,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export function validationError(
  details: Record<string, string[]>,
  message = "Validation failed",
) {
  return new AppError(422, "VALIDATION_FAILED", message, details);
}
