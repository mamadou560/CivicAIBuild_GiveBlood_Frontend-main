import type { NextFunction, Request, Response } from "express";

import { AppError } from "../lib/errors.js";
import { verifyToken, type ActorType } from "../lib/jwt.js";

declare global {
  namespace Express {
    interface Request {
      actor?: { id: number; type: ActorType };
    }
  }
}

function parseBearer(header: string | undefined): string | null {
  if (!header?.startsWith("Bearer ")) return null;
  return header.slice(7).trim() || null;
}

export function requireAuth(...allowed: ActorType[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const token = parseBearer(req.headers.authorization);
    if (!token) {
      return next(new AppError(401, "UNAUTHENTICATED", "Authentication required"));
    }
    try {
      const payload = verifyToken(token);
      if (allowed.length > 0 && !allowed.includes(payload.type)) {
        return next(new AppError(403, "FORBIDDEN", "Insufficient permissions"));
      }
      req.actor = { id: payload.sub, type: payload.type };
      next();
    } catch {
      next(new AppError(401, "UNAUTHENTICATED", "Invalid or expired token"));
    }
  };
}

export function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  const token = parseBearer(req.headers.authorization);
  if (!token) return next();
  try {
    const payload = verifyToken(token);
    req.actor = { id: payload.sub, type: payload.type };
  } catch {
    /* ignore invalid optional token */
  }
  next();
}
