import type { Response } from "express";

export function success<T>(res: Response, data: T, status = 200, meta?: Record<string, unknown>) {
  if (status === 204) {
    return res.status(204).send();
  }
  return res.status(status).json(meta ? { data, meta } : { data });
}
