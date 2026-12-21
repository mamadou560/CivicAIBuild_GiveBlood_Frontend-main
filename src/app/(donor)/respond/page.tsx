import type { Metadata } from "next";

import { loadReplyContext } from "@/lib/alerts/email-reply";
import { isReplyAction, verifyReplyToken } from "@/lib/alerts/response-link";

import { ReplyPanel } from "./reply-panel";

export const metadata: Metadata = {
  title: "Reply to blood request",
  robots: { index: false, follow: false },
};

/**
 * Landing page for the one-tap links in alert emails. Opening it never records
 * an answer; the donor confirms with a button (mail scanners open links too).
 */
export default async function EmailReplyPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const token = typeof params.t === "string" ? params.t : null;
  const action = isReplyAction(params.a) ? params.a : "accepted";

  const verified = verifyReplyToken(token);
  if (!verified.ok || !token) {
    return <ReplyPanel state={{ kind: "invalid" }} />;
  }

  let context;
  try {
    context = await loadReplyContext(verified.token);
  } catch {
    return <ReplyPanel state={{ kind: "error" }} />;
  }
  if (!context) {
    return <ReplyPanel state={{ kind: "invalid" }} />;
  }

  return (
    <ReplyPanel
      state={{ kind: "ready", token, action, context }}
    />
  );
}
