// Server-only: uses node:crypto and the server secret.
import { createHmac, timingSafeEqual } from "node:crypto";

import { alertAppOrigin } from "@/lib/alerts/send-email";

/**
 * Signed one-tap reply links for alert emails.
 *
 * A token names one donor and one Blood Request and is signed with a server
 * secret, so it can only answer that donor's own alert. Opening the link only
 * shows a confirm page; the answer is recorded when the donor presses the
 * button (mail scanners that pre-open links cannot accept on their behalf).
 */
const LINK_TTL_SECONDS = 72 * 60 * 60;

export type ReplyAction = "accepted" | "declined";

export interface ReplyToken {
  donorId: number;
  requestId: number;
  expiresAt: number;
}

function secret(): string {
  const value =
    process.env.ALERT_LINK_SECRET?.trim() ||
    process.env.CRON_SECRET?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!value) throw new Error("No secret configured for alert reply links");
  return value;
}

function sign(payload: string): string {
  return createHmac("sha256", secret())
    .update(`alert-reply:${payload}`)
    .digest("base64url");
}

export function createReplyToken(donorId: number, requestId: number): string {
  const expiresAt = Math.floor(Date.now() / 1000) + LINK_TTL_SECONDS;
  const payload = `${donorId}.${requestId}.${expiresAt}`;
  return `${payload}.${sign(payload)}`;
}

export type VerifyResult =
  | { ok: true; token: ReplyToken }
  | { ok: false; reason: "invalid" | "expired" };

export function verifyReplyToken(raw: string | null | undefined): VerifyResult {
  if (!raw) return { ok: false, reason: "invalid" };
  const parts = raw.split(".");
  if (parts.length !== 4) return { ok: false, reason: "invalid" };

  const [donor, request, expires, signature] = parts;
  if (!/^\d+$/.test(donor) || !/^\d+$/.test(request) || !/^\d+$/.test(expires)) {
    return { ok: false, reason: "invalid" };
  }

  const expected = Buffer.from(sign(`${donor}.${request}.${expires}`));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) {
    return { ok: false, reason: "invalid" };
  }

  const expiresAt = Number(expires);
  if (expiresAt < Math.floor(Date.now() / 1000)) {
    return { ok: false, reason: "expired" };
  }

  return {
    ok: true,
    token: { donorId: Number(donor), requestId: Number(request), expiresAt },
  };
}

export function isReplyAction(value: unknown): value is ReplyAction {
  return value === "accepted" || value === "declined";
}

export function replyLink(token: string, action: ReplyAction): string {
  const params = new URLSearchParams({ t: token, a: action });
  return `${alertAppOrigin()}/respond?${params.toString()}`;
}
