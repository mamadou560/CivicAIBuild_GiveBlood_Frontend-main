// Server-only: service-role queries for one-tap email replies.
import type { ReplyAction, ReplyToken } from "@/lib/alerts/response-link";
import { createAdminClient } from "@/lib/supabase/admin";

export interface ReplyContext {
  requestId: number;
  donorFirstName: string;
  bloodType: string;
  unitsNeeded: number;
  urgency: "critical" | "urgent" | "routine";
  hospitalName: string;
  hospitalCity: string;
  hospitalLatitude: number | null;
  hospitalLongitude: number | null;
  isOpen: boolean;
  myResponse: "accepted" | "declined" | "no_response";
  /** Only after the donor accepted (same rule as the in-app request page). */
  contact: { name: string; phone: string } | null;
}

export type ReplyErrorCode =
  | "NOT_FOUND"
  | "CLOSED"
  | "CONFLICT"
  | "NOT_AVAILABLE"
  | "NOT_ELIGIBLE"
  | "SERVER_ERROR";

export class ReplyError extends Error {
  constructor(public code: ReplyErrorCode, message?: string) {
    super(message ?? code);
  }
}

type One<T> = T | T[] | null;
function one<T>(rel: One<T>): T | null {
  if (!rel) return null;
  return Array.isArray(rel) ? (rel[0] ?? null) : rel;
}

export async function loadReplyContext(
  token: ReplyToken,
): Promise<ReplyContext | null> {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("donor_responses")
    .select(
      `
      status,
      donors ( name ),
      blood_requests (
        id, units_needed, urgency, status, expires_at, contact_name, contact_phone,
        blood_types ( code ),
        hospitals ( name, city, latitude, longitude )
      )
    `,
    )
    .eq("donor_id", token.donorId)
    .eq("blood_request_id", token.requestId)
    .maybeSingle();

  if (error) throw new ReplyError("SERVER_ERROR", error.message);
  if (!data) return null;

  type Row = {
    status: ReplyContext["myResponse"];
    donors: One<{ name: string }>;
    blood_requests: One<{
      id: number;
      units_needed: number;
      urgency: ReplyContext["urgency"];
      status: string;
      expires_at: string;
      contact_name: string;
      contact_phone: string;
      blood_types: One<{ code: string }>;
      hospitals: One<{
        name: string;
        city: string;
        latitude: number | null;
        longitude: number | null;
      }>;
    }>;
  };

  const row = data as unknown as Row;
  const request = one(row.blood_requests);
  const hospital = one(request?.hospitals ?? null);
  if (!request || !hospital) return null;

  const isOpen =
    (request.status === "open" || request.status === "partially_fulfilled") &&
    new Date(request.expires_at).getTime() > Date.now();

  const donorName = one(row.donors)?.name?.trim() ?? "";

  return {
    requestId: request.id,
    donorFirstName: donorName.split(/\s+/)[0] ?? "",
    bloodType: one(request.blood_types)?.code ?? "any",
    unitsNeeded: request.units_needed,
    urgency: request.urgency,
    hospitalName: hospital.name,
    hospitalCity: hospital.city,
    hospitalLatitude: hospital.latitude != null ? Number(hospital.latitude) : null,
    hospitalLongitude: hospital.longitude != null ? Number(hospital.longitude) : null,
    isOpen,
    myResponse: row.status,
    contact:
      row.status === "accepted"
        ? { name: request.contact_name, phone: request.contact_phone }
        : null,
  };
}

export async function recordEmailReply(
  token: ReplyToken,
  action: ReplyAction,
): Promise<ReplyContext> {
  const supabase = createAdminClient();
  const { error } = await supabase.rpc("donor_respond_via_link", {
    p_donor_id: token.donorId,
    p_request_id: token.requestId,
    p_status: action,
  });

  if (error) {
    const msg = error.message.toUpperCase();
    if (msg.includes("NOT_ELIGIBLE")) throw new ReplyError("NOT_ELIGIBLE");
    if (msg.includes("NOT_AVAILABLE")) throw new ReplyError("NOT_AVAILABLE");
    if (msg.includes("CLOSED")) throw new ReplyError("CLOSED");
    if (msg.includes("CONFLICT")) throw new ReplyError("CONFLICT");
    if (msg.includes("NOT_FOUND")) throw new ReplyError("NOT_FOUND");
    throw new ReplyError("SERVER_ERROR", error.message);
  }

  const context = await loadReplyContext(token);
  if (!context) throw new ReplyError("NOT_FOUND");
  return context;
}
