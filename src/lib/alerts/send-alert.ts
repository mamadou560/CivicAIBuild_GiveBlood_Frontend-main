import {
  alertAppOrigin,
  getAlertEmailConfig,
  getSmtpEmailConfig,
  resendFromAddress,
  sendResendEmail,
  sendSmtpEmail,
  sendViaSupabaseFunction,
} from "@/lib/alerts/send-email";
import { createReplyToken, replyLink } from "@/lib/alerts/response-link";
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

/** Sentence case: all-caps subjects are a common spam signal. */
export function emergencyAlertSubject(input: EmergencyAlertInput): string {
  const tag = input.urgency === "routine" ? "Blood request" : "Urgent";
  return `${tag}: ${input.bloodType} blood needed at ${shortHospital(input.hospitalName)}`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function emailButton(href: string, label: string, primary: boolean): string {
  const bg = primary ? "#dc2626" : "#ffffff";
  const fg = primary ? "#ffffff" : "#0f172a";
  const border = primary ? "#dc2626" : "#cbd5e1";
  return `<a href="${escapeHtml(href)}" style="display:block;margin:0 0 10px 0;padding:13px 18px;border:1px solid ${border};border-radius:8px;background:${bg};color:${fg};font-size:15px;font-weight:bold;text-align:center;text-decoration:none;">${escapeHtml(label)}</a>`;
}

/**
 * HTML version of the alert, sent alongside the plain text (text-only bulk
 * mail scores worse with spam filters). Same signed one-tap reply links.
 */
export function emergencyAlertEmailHtml(input: EmergencyAlertInput): string {
  const token = createReplyToken(input.donorId, input.requestId);
  const details = `${alertAppOrigin()}/requests/${input.requestId}`;
  const hospital = escapeHtml(input.hospitalName.trim());
  const city = escapeHtml(input.city);
  const blood = escapeHtml(input.bloodType);
  const urgency =
    input.urgency === "critical" ? "Critical" : input.urgency === "urgent" ? "Urgent" : "Routine";
  return `<!DOCTYPE html>
<html lang="en"><body style="margin:0;padding:0;background:#f8fafc;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;padding:24px 12px;"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;">
<tr><td style="padding:28px 28px 12px 28px;">
<p style="margin:0 0 16px 0;font-size:15px;font-weight:bold;color:#dc2626;">GiveBlood Gambia</p>
<h1 style="margin:0 0 8px 0;font-size:20px;line-height:1.3;">${blood} blood is needed</h1>
<p style="margin:0 0 4px 0;font-size:15px;line-height:1.5;color:#334155;">${hospital}, ${city}</p>
<p style="margin:0 0 20px 0;font-size:14px;color:#64748b;">Priority: ${urgency}</p>
<p style="margin:0 0 12px 0;font-size:15px;font-weight:bold;">Can you donate?</p>
${emailButton(replyLink(token, "accepted"), "Yes, I can come", true)}
${emailButton(replyLink(token, "declined"), "Not this time", false)}
<p style="margin:12px 0 20px 0;font-size:14px;"><a href="${escapeHtml(details)}" style="color:#dc2626;">See the request details</a></p>
</td></tr>
<tr><td style="padding:16px 28px 24px 28px;border-top:1px solid #e2e8f0;">
<p style="margin:0;font-size:12px;line-height:1.5;color:#64748b;">You get this email because you registered as a blood donor with GiveBlood Gambia and chose email alerts. To pause alerts, turn off availability in your donor profile.</p>
</td></tr></table>
</td></tr></table>
</body></html>`;
}

export function emergencyAlertBody(input: EmergencyAlertInput): string {
  const tag = input.urgency === "routine" ? "REQUEST" : "URGENT";
  const link = `${alertAppOrigin()}/requests/${input.requestId}`;
  return [
    `${tag}: ${input.bloodType} blood needed at ${shortHospital(input.hospitalName)}, ${input.city}.`,
    `Open this link to accept or decline: ${link}`,
  ].join("\n\n");
}

/** Email text with signed one-tap reply links. Not stored: the log keeps emergencyAlertBody. */
export function emergencyAlertEmailText(input: EmergencyAlertInput): string {
  const tag = input.urgency === "routine" ? "REQUEST" : "URGENT";
  const token = createReplyToken(input.donorId, input.requestId);
  const details = `${alertAppOrigin()}/requests/${input.requestId}`;
  return [
    `${tag}: ${input.bloodType} blood needed at ${shortHospital(input.hospitalName)}, ${input.city}.`,
    "Can you donate? Tap one:",
    `YES, I can come:\n${replyLink(token, "accepted")}`,
    `NO, not this time:\n${replyLink(token, "declined")}`,
    `See the details: ${details}`,
  ].join("\n\n");
}

async function deliverEmail(
  to: string,
  subject: string,
  body: string,
  html?: string,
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
      const id = await sendSmtpEmail(to, subject, body, smtp, html);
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
      }, html);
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
    ? await deliverEmail(to, subject, emergencyAlertEmailText(input), emergencyAlertEmailHtml(input))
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
    error_message:
      result.status === "failed" ? (result.error ?? "Send failed").slice(0, 500) : null,
  });
  if (error) {
    throw new Error(error.message);
  }
}
