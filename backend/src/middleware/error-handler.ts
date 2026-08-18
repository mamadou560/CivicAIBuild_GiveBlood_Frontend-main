import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";

import { AppError } from "../lib/errors.js";

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
) {
  if (err instanceof AppError) {
    return res.status(err.status).json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.details ? { details: err.details } : {}),
      },
    });
  }

  if (err instanceof ZodError) {
    const details: Record<string, string[]> = {};
    for (const issue of err.issues) {
      const key = issue.path.join(".") || "body";
      details[key] = details[key] ?? [];
      details[key].push(issue.message);
    }
    return res.status(422).json({
      error: {
        code: "VALIDATION_FAILED",
        message: "Validation failed",
        details,
      },
    });
  }

  console.error(err);
  return res.status(500).json({
    error: {
      code: "SERVER_ERROR",
      message: "Internal server error",
    },
  });
}

export function notImplemented(_req: Request, res: Response) {
  return res.status(501).json({
    error: {
      code: "SERVER_ERROR",
      message: "Endpoint not implemented yet",
    },
  });
}
