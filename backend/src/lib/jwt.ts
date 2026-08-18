import jwt from "jsonwebtoken";

import { env } from "../config/env.js";

export type ActorType = "donor" | "staff" | "admin";

export interface TokenPayload {
  sub: number;
  type: ActorType;
}

export function signToken(payload: TokenPayload): string {
  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions["expiresIn"],
  });
}

export function verifyToken(token: string): TokenPayload {
  const decoded = jwt.verify(token, env.JWT_SECRET);
  if (typeof decoded === "string" || !decoded || typeof decoded !== "object") {
    throw new Error("Invalid token");
  }
  const payload = decoded as jwt.JwtPayload & Partial<TokenPayload>;
  if (typeof payload.sub !== "number" || !payload.type) {
    throw new Error("Invalid token payload");
  }
  return { sub: payload.sub, type: payload.type };
}
