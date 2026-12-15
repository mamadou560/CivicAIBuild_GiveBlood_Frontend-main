import { SMTPClient } from "https://deno.land/x/denomailer@1.6.0/mod.ts";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isServiceRole(req: Request): boolean {
  const header = req.headers.get("Authorization") ?? "";
  const token = header.replace(/^Bearer\s+/i, "");
  const payload = token.split(".")[1];
  if (!payload) return false;
  try {
    const padded = payload.replace(/-/g, "+").replace(/_/g, "/");
    const json = JSON.parse(atob(padded)) as { role?: string };
    return json.role === "service_role";
  } catch {
    return false;
  }
}

function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return json(405, { error: "Method not allowed" });
  }
  if (!isServiceRole(req)) {
    return json(401, { error: "Unauthorized" });
  }

  let body: { to?: unknown; subject?: unknown; text?: unknown };
  try {
    body = await req.json();
  } catch {
    return json(400, { error: "Invalid JSON" });
  }

  const to = typeof body.to === "string" ? body.to.trim().toLowerCase() : "";
  const subject = typeof body.subject === "string" ? body.subject.trim() : "";
  const text = typeof body.text === "string" ? body.text : "";
  if (!EMAIL_RE.test(to) || subject.length === 0 || subject.length > 200 || text.length === 0 || text.length > 5000) {
    return json(400, { error: "Invalid email payload" });
  }

  const user = Deno.env.get("SMTP_USER")?.trim();
  const pass = Deno.env.get("SMTP_PASS")?.trim();
  const from = Deno.env.get("EMAIL_FROM")?.trim();
  const host = Deno.env.get("SMTP_HOST")?.trim() || "smtp.gmail.com";
  const port = Number(Deno.env.get("SMTP_PORT")?.trim() || "465");
  if (!user || !pass || !from || !Number.isFinite(port)) {
    return json(500, { error: "Email is not configured" });
  }

  const client = new SMTPClient({
    connection: {
      hostname: host,
      port,
      tls: port === 465,
      auth: { username: user, password: pass },
    },
  });

  try {
    await client.send({ from, to, subject, content: text });
    return json(200, { id: "smtp" });
  } catch (err) {
    const message = err instanceof Error ? err.message : "SMTP send failed";
    return json(502, { error: `Email send failed: ${message}` });
  } finally {
    try {
      await client.close();
    } catch {
      /* connection already closed */
    }
  }
});
