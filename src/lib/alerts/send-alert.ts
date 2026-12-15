import {
  alertAppOrigin,
  getAlertEmailConfig,
  getSmtpEmailConfig,
  resendFromAddress,
  sendResendEmail,
  sendSmtpEmail,
  sendViaSupabaseFunction,
} from "@/lib/alerts/send-email";
import { createAdminClient } from "@/lib/supabase/admin";

export type AlertChannel = "email";

export interface EmergencyAlertInput {
  donorId: number;
  requestId: number;
  email: string | null;
  phone: string;
  bloodType: string;
  hospitalName: string;
  city: string;
  urgency: "critical" | "urgent" | "routine";
}

function shortHospital(name: string): string {
  const trimmed = name.trim();
  if (trimmed.length <= 32) return trimmed;
  return `${trimmed.slice(0, 31)}`;
}

export function emergencyAlertSubject(input: EmergencyAlertInput): string {
  const tag = input.urgency === "routine" ? "REQUEST" : "URGENT";
  return `${tag}: ${input.bloodType} blood needed at ${shortHospital(input.hospitalName)}`;
}

export function emergencyAlertBody(input: EmergencyAlertInput): string {
  const tag = input.urgency === "routine" ? "REQUEST" : "URGENT";
  const link = `${alertAppOrigin()}/requests/${input.requestId}`;
  return [
    `${tag}: ${input.bloodType} blood needed at ${shortHospital(input.hospitalName)}, ${input.city}.`,
    `Open this link to accept or decline: ${link}`,
  ].join("\n\n");
}

async function deliverEmail(
  to: string,
  subject: string,
  body: string,
): Promise<{ status: "sent" | "failed"; providerId: string | null; error?: string }> {
  const errors: string[] = [];

  try {
    const id = await sendViaSupabaseFunction(to, subject, body);
    return { status: "sent", providerId: id };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Send failed";
    if (!message.includes("not deployed") && !message.includes("not configured")) {
      errors.push(message);
    }
  }

  const smtp = getSmtpEmailConfig();
  if (smtp) {
    try {
      const id = await sendSmtpEmail(to, subject, body, smtp);
      return { status: "sent", providerId: id };
    } catch (err) {
      errors.push(err instanceof Error ? err.message : "Send failed");
    }
  } else if (process.env.SMTP_HOST?.trim()) {
    errors.push("Email is not configured (SMTP_PASS)");
  }

  const resend = getAlertEmailConfig();
  if (resend) {
    try {
      const id = await sendResendEmail(to, subject, body, {
        ...resend,
        from: resendFromAddress(resend.from),
      });
      return { status: "sent", providerId: id };
    } catch (err) {
      errors.push(err instanceof Error ? err.message : "Send failed");
    }
  } else if (process.env.EMAIL_PROVIDER === "resend") {
    errors.push("Email is not configured (RESEND_API_KEY, EMAIL_FROM)");
  }

  if (errors.length === 0) {
    return { status: "sent", providerId: "console" };
  }
  return {
    status: "failed",
    providerId: null,
    error: errors[0],
  };
}

export async function sendEmergencyAlerts(
  input: EmergencyAlertInput,
): Promise<void> {
  const supabase = createAdminClient();
  const body = emergencyAlertBody(input);
  const subject = emergencyAlertSubject(input);
  const now = new Date().toISOString();
  const to = input.email?.trim().toLowerCase() ?? "";

  const result = to
    ? await deliverEmail(to, subject, body)
    : {
        status: "failed" as const,
        providerId: null,
        error: "Donor has no email",
      };

  const { error } = await supabase.from("notification_logs").insert({
    donor_id: input.donorId,
    blood_request_id: input.requestId,
    channel: "email",
    type: "emergency_alert",
    recipient_phone: input.phone,
    recipient_email: to || null,
    message_body: body,
    status: result.status,
    provider_message_id: result.providerId,
    sent_at: result.status === "sent" ? now : null,
  });
  if (error) {
    throw new Error(error.message);
  }
}
