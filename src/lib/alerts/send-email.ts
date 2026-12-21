import dns from "node:dns/promises";

import nodemailer from "nodemailer";

export interface AlertEmailConfig {
  apiKey: string;
  from: string;
}

export interface SmtpEmailConfig {
  host: string;
  port: number;
  user: string;
  pass: string;
  from: string;
}

export function getSmtpEmailConfig(): SmtpEmailConfig | null {
  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  const port = Number(process.env.SMTP_PORT?.trim() || "465");
  if (!host || !user || !pass || !from || !Number.isFinite(port)) return null;
  return { host, port, user, pass, from };
}

const RESEND_TEST_FROM = "GiveBlood <onboarding@resend.dev>";

export function getAlertEmailConfig(): AlertEmailConfig | null {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  if (!apiKey || !from) return null;
  return { apiKey, from };
}

/** Resend's test sender only accepts mail from onboarding@resend.dev. */
export function resendFromAddress(configuredFrom: string): string {
  const match = configuredFrom.match(/<([^>]+)>/);
  const email = (match?.[1] ?? configuredFrom).trim().toLowerCase();
  if (email.endsWith("@resend.dev")) return configuredFrom;
  return RESEND_TEST_FROM;
}

export function alertAppOrigin(): string {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");
  const vercelUrl = process.env.NEXT_PUBLIC_VERCEL_URL?.replace(/\/$/, "");
  return (
    siteUrl || (vercelUrl ? `https://${vercelUrl}` : "") || "http://localhost:3000"
  );
}

type ResendEmailResponse = {
  id?: string;
  message?: string;
  error?: { message?: string };
};

export async function sendResendEmail(
  to: string,
  subject: string,
  text: string,
  config?: AlertEmailConfig,
  html?: string,
): Promise<string> {
  const resolved = config ?? getAlertEmailConfig();
  if (!resolved) {
    throw new Error("Email is not configured (RESEND_API_KEY, EMAIL_FROM)");
  }

  let response: Response;
  try {
    response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resolved.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: resolved.from,
        to: [to],
        subject,
        text,
        ...(html ? { html } : {}),
      }),
      signal: AbortSignal.timeout(15_000),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Resend request failed";
    throw new Error(`Email network error: ${message}`);
  }

  let payload: ResendEmailResponse = {};
  try {
    payload = (await response.json()) as ResendEmailResponse;
  } catch {
    throw new Error(`Email send failed (${response.status})`);
  }

  const id = payload.id;
  if (!response.ok || !id) {
    throw new Error(
      payload.error?.message ?? payload.message ?? `Email send failed (${response.status})`,
    );
  }

  return id;
}

type FunctionEmailResponse = {
  id?: string;
  error?: string;
};

export async function sendViaSupabaseFunction(
  to: string,
  subject: string,
  text: string,
): Promise<string> {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!base || !key) {
    throw new Error("Email function is not configured");
  }

  let response: Response;
  try {
    response = await fetch(`${base}/functions/v1/send-alert-email`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ to, subject, text }),
      signal: AbortSignal.timeout(20_000),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Email function request failed";
    throw new Error(`Email network error: ${message}`);
  }

  let payload: FunctionEmailResponse = {};
  try {
    payload = (await response.json()) as FunctionEmailResponse;
  } catch {
    payload = {};
  }

  if (response.status === 404) {
    throw new Error("Email function is not deployed");
  }
  if (!response.ok || !payload.id) {
    throw new Error(payload.error ?? `Email function failed (${response.status})`);
  }
  return payload.id;
}

export async function sendSmtpEmail(
  to: string,
  subject: string,
  text: string,
  config?: SmtpEmailConfig,
  html?: string,
): Promise<string> {
  const resolved = config ?? getSmtpEmailConfig();
  if (!resolved) {
    throw new Error("Email is not configured (SMTP_HOST, SMTP_USER, SMTP_PASS, EMAIL_FROM)");
  }

  let host = resolved.host;
  try {
    const v4 = await dns.resolve4(resolved.host);
    if (v4[0]) host = v4[0];
  } catch {
    host = resolved.host;
  }

  const transport = nodemailer.createTransport({
    host,
    port: resolved.port,
    secure: resolved.port === 465,
    auth: { user: resolved.user, pass: resolved.pass },
    tls: { servername: resolved.host },
    connectionTimeout: 8_000,
    greetingTimeout: 8_000,
    socketTimeout: 15_000,
  });

  try {
    const info = await transport.sendMail({
      from: resolved.from,
      to,
      subject,
      text,
      ...(html ? { html } : {}),
    });
    return info.messageId || "smtp";
  } catch (err) {
    const message = err instanceof Error ? err.message : "SMTP send failed";
    throw new Error(`Email send failed: ${message}`);
  }
}
