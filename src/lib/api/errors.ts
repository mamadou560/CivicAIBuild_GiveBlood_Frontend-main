import type { FieldValues, Path, UseFormSetError } from "react-hook-form";

export const API_ERROR_CODES = [
  "VALIDATION_FAILED",
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "NOT_FOUND",
  "CONFLICT",
  "RATE_LIMITED",
  "SERVER_ERROR",
  "OTP_EXPIRED",
  "OTP_INVALID",
  "EMAIL_NOT_CONFIRMED",
] as const;

export type ApiErrorCode = (typeof API_ERROR_CODES)[number];

export type ApiErrorDetails = Record<string, string[]>;

export interface ApiErrorBody {
  error: {
    code: ApiErrorCode;
    message: string;
    details?: ApiErrorDetails;
  };
}

export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly details?: ApiErrorDetails;
  readonly status: number;

  constructor(status: number, body: ApiErrorBody["error"]) {
    super(body.message);
    this.name = "ApiError";
    this.status = status;
    this.code = body.code;
    this.details = body.details;
  }
}

function isApiErrorBody(value: unknown): value is ApiErrorBody {
  if (!value || typeof value !== "object") return false;
  const error = (value as { error?: unknown }).error;
  if (!error || typeof error !== "object") return false;
  const code = (error as { code?: unknown }).code;
  return typeof code === "string" && (API_ERROR_CODES as readonly string[]).includes(code);
}

export function toApiError(status: number, body: unknown): ApiError {
  if (isApiErrorBody(body)) {
    return new ApiError(status, body.error);
  }
  return new ApiError(status, {
    code: "SERVER_ERROR",
    message: `Request failed with status ${status}`,
  });
}

export function mapApiErrorToForm<TFormValues extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<TFormValues>,
): boolean {
  if (!(error instanceof ApiError)) return false;
  if (error.code !== "VALIDATION_FAILED" || !error.details) return false;

  for (const [field, reasons] of Object.entries(error.details)) {
    if (!reasons?.length) continue;
    setError(field as Path<TFormValues>, {
      type: "server",
      message: reasons[0],
    });
  }
  return true;
}
