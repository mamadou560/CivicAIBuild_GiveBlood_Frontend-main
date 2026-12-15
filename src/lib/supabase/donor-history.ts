import { ApiError } from "@/lib/api/errors";
import { requireAuthenticatedDonor } from "@/lib/supabase/donor-queries";
import type { Database } from "@/lib/supabase/database.types";

type HistoryRow =
  Database["public"]["Functions"]["donor_response_history"]["Returns"][number];

export type ResponseOutcome =
  | "donated"
  | "arrived"
  | "accepted"
  | "declined"
  | "no_response";

export interface ResponseHistoryItem {
  responseId: number;
  requestId: number;
  outcome: ResponseOutcome;
  alertedAt: string;
  respondedAt: string | null;
  bloodType: string;
  urgency: HistoryRow["urgency"];
  requestStatus: HistoryRow["request_status"];
  hospitalName: string;
  hospitalCity: string;
}

export type NotificationType =
  Database["public"]["Tables"]["notification_logs"]["Row"]["type"];

export interface InboxItem {
  id: number;
  type: Exclude<NotificationType, "otp">;
  channel: Database["public"]["Tables"]["notification_logs"]["Row"]["channel"];
  status: Database["public"]["Tables"]["notification_logs"]["Row"]["status"];
  body: string;
  requestId: number | null;
  createdAt: string;
}

function toApiError(error: { code?: string; message?: string }): ApiError {
  const forbidden = error.code === "42501";
  return new ApiError(forbidden ? 403 : 500, {
    code: forbidden ? "FORBIDDEN" : "SERVER_ERROR",
    message: error.message ?? "Request failed",
  });
}

function outcomeOf(row: HistoryRow): ResponseOutcome {
  if (row.donated_at) return "donated";
  if (row.arrived_at) return "arrived";
  if (row.response_status === "accepted") return "accepted";
  if (row.response_status === "declined") return "declined";
  return "no_response";
}

/** Every alert the donor received and how they responded (newest first). */
export async function fetchResponseHistory(): Promise<ResponseHistoryItem[]> {
  const { supabase } = await requireAuthenticatedDonor();
  const { data, error } = await supabase.rpc("donor_response_history");
  if (error) throw toApiError(error);

  return (data ?? []).map((row) => ({
    responseId: row.response_id,
    requestId: row.request_id,
    outcome: outcomeOf(row),
    alertedAt: row.alerted_at,
    respondedAt: row.responded_at,
    bloodType: row.blood_type,
    urgency: row.urgency,
    requestStatus: row.request_status,
    hospitalName: row.hospital_name,
    hospitalCity: row.hospital_city,
  }));
}

/**
 * Messages sent to the donor (newest first). OTP messages are excluded:
 * they contain sign-in codes and have no value once used.
 */
export async function fetchInbox(): Promise<InboxItem[]> {
  const { supabase, donorId } = await requireAuthenticatedDonor();
  const { data, error } = await supabase
    .from("notification_logs")
    .select("id, type, channel, status, message_body, blood_request_id, created_at")
    .eq("donor_id", donorId)
    .neq("type", "otp")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw toApiError(error);

  return (data ?? []).map((row) => ({
    id: row.id,
    type: row.type as InboxItem["type"],
    channel: row.channel,
    status: row.status,
    body: row.message_body,
    requestId: row.blood_request_id,
    createdAt: row.created_at,
  }));
}
