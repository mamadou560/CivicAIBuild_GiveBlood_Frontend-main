"use client";

import * as React from "react";
import Link from "next/link";
import { useMutation } from "@tanstack/react-query";
import {
  CheckCircle2,
  Droplets,
  Info,
  Loader2,
  MapPin,
  Phone,
  XCircle,
} from "lucide-react";

import { BloodTypeBadge, UrgencyBadge } from "@/components/badges";
import { Button, buttonVariants } from "@/components/ui/button";
import type { BloodTypeWithAny } from "@/lib/api/donor";
import type { ReplyContext } from "@/lib/alerts/email-reply";
import type { ReplyAction } from "@/lib/alerts/response-link";
import { messages } from "@/lib/i18n/messages";
import { cn } from "@/lib/utils";

const t = messages.emailReply;

export type ReplyPanelState =
  | { kind: "invalid" }
  | { kind: "error" }
  | {
      kind: "ready";
      token: string;
      action: ReplyAction;
      context: ReplyContext;
    };

type ApiErrorBody = { error?: { code?: string; message?: string } };

class ReplyFailed extends Error {
  constructor(public code: string) {
    super(code);
  }
}

async function postReply(token: string, action: ReplyAction): Promise<ReplyContext> {
  const response = await fetch("/api/alerts/respond", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ t: token, a: action }),
  });
  const payload = (await response.json().catch(() => ({}))) as
    | { data: ReplyContext }
    | ApiErrorBody;
  if (!response.ok || !("data" in payload)) {
    throw new ReplyFailed((payload as ApiErrorBody).error?.code ?? "SERVER_ERROR");
  }
  return payload.data;
}

export function ReplyPanel({ state }: { state: ReplyPanelState }) {
  return (
    <section className="mx-auto flex w-full max-w-md flex-col gap-6 px-4 py-8">
      <Link
        href="/"
        className="flex w-fit items-center gap-2 text-brand transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <Droplets aria-hidden className="size-6" />
        <span className="text-sm font-semibold">{messages.app.name}</span>
      </Link>

      {state.kind === "ready" ? (
        <ReadyPanel
          token={state.token}
          initialAction={state.action}
          initialContext={state.context}
        />
      ) : (
        <Notice
          tone="neutral"
          title={state.kind === "invalid" ? t.invalidTitle : messages.errors.genericTitle}
          body={state.kind === "invalid" ? t.invalidBody : t.error}
          action={<SignInLink />}
        />
      )}
    </section>
  );
}

function ReadyPanel({
  token,
  initialAction,
  initialContext,
}: {
  token: string;
  initialAction: ReplyAction;
  initialContext: ReplyContext;
}) {
  const [context, setContext] = React.useState(initialContext);
  const [problem, setProblem] = React.useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: (action: ReplyAction) => postReply(token, action),
    onSuccess: (next) => {
      setProblem(null);
      setContext(next);
    },
    onError: (error) => {
      const code = error instanceof ReplyFailed ? error.code : "SERVER_ERROR";
      if (code === "CLOSED") {
        setContext((prev) => ({ ...prev, isOpen: false }));
        setProblem(null);
        return;
      }
      setProblem(
        code === "NOT_ELIGIBLE"
          ? t.notEligibleBody
          : code === "NOT_AVAILABLE"
            ? t.notAvailableBody
            : code === "LINK_EXPIRED" || code === "LINK_INVALID"
              ? t.invalidBody
              : t.error,
      );
    },
  });

  const answered = context.myResponse !== "no_response";

  return (
    <>
      <RequestSummary context={context} />

      {answered ? (
        <AnsweredPanel context={context} />
      ) : !context.isOpen ? (
        <Notice tone="neutral" title={t.closedTitle} body={t.closedBody} />
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-foreground">
            {t.greeting(context.donorFirstName)}{" "}
            {initialAction === "accepted" ? t.askAccept : t.askDecline}
          </p>
          <ActionButtons
            primary={initialAction}
            pending={mutation.isPending ? (mutation.variables ?? null) : null}
            onChoose={(action) => mutation.mutate(action)}
          />
        </div>
      )}

      {problem ? (
        <p role="alert" className="text-sm font-medium text-emergency">
          {problem}
        </p>
      ) : null}
    </>
  );
}

function RequestSummary({ context }: { context: ReplyContext }) {
  const bloodType = context.bloodType as BloodTypeWithAny;
  return (
    <header className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5 shadow-sm">
      <div className="flex flex-wrap items-center gap-2">
        <BloodTypeBadge type={bloodType} />
        <UrgencyBadge urgency={context.urgency} size="sm" />
      </div>
      <h1 className="page-title text-foreground">
        {bloodType === "any"
          ? messages.request.anyBloodNeeded
          : messages.request.bloodNeeded(bloodType)}
      </h1>
      <p className="flex items-start gap-2 text-sm text-muted-foreground">
        <MapPin aria-hidden className="mt-0.5 size-4 shrink-0" />
        <span>
          <span className="font-semibold text-foreground">{context.hospitalName}</span>
          {context.hospitalCity ? `, ${context.hospitalCity}` : ""}
          <span aria-hidden className="px-1.5">
            ·
          </span>
          {t.unitsNeeded(context.unitsNeeded)}
        </span>
      </p>
    </header>
  );
}

function ActionButtons({
  primary,
  pending,
  onChoose,
}: {
  primary: ReplyAction;
  pending: ReplyAction | null;
  onChoose: (action: ReplyAction) => void;
}) {
  const order: ReplyAction[] =
    primary === "accepted" ? ["accepted", "declined"] : ["declined", "accepted"];

  return (
    <div className="flex flex-col gap-3">
      {order.map((action, index) => {
        const isPrimary = index === 0;
        const busy = pending === action;
        return (
          <Button
            key={action}
            type="button"
            variant={isPrimary ? "default" : "ghost"}
            disabled={pending != null}
            onClick={() => onChoose(action)}
            className={cn(
              "w-full font-semibold",
              isPrimary ? "h-14 text-base" : "h-11 text-muted-foreground",
              isPrimary &&
                action === "accepted" &&
                "bg-green-600 text-white hover:bg-green-600/90 disabled:bg-green-600/70",
            )}
          >
            {busy ? (
              <>
                <Loader2 aria-hidden className="mr-2 size-4 animate-spin" />
                {t.saving}
              </>
            ) : action === "accepted" ? (
              t.confirmAccept
            ) : (
              t.confirmDecline
            )}
          </Button>
        );
      })}
    </div>
  );
}

/** Answers are final once given (same rule as the app), so no switch is offered. */
function AnsweredPanel({ context }: { context: ReplyContext }) {
  if (context.myResponse === "accepted") {
    const directions =
      context.hospitalLatitude != null && context.hospitalLongitude != null
        ? `https://www.google.com/maps/dir/?api=1&destination=${context.hospitalLatitude},${context.hospitalLongitude}`
        : null;

    return (
      <div className="flex flex-col gap-3 rounded-xl bg-green-50 p-4 ring-1 ring-green-200">
        <div className="flex items-start gap-2">
          <CheckCircle2 aria-hidden className="mt-0.5 size-5 shrink-0 text-green-600" />
          <div className="flex flex-col gap-1">
            <p className="text-sm font-semibold text-green-900">{t.acceptedTitle}</p>
            <p className="text-sm text-green-800">{t.acceptedBody}</p>
          </div>
        </div>
        {context.contact ? (
          <a
            href={`tel:${context.contact.phone}`}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-green-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-green-600/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700"
          >
            <Phone aria-hidden className="size-4" />
            {t.callContact(context.contact.name, context.contact.phone)}
          </a>
        ) : null}
        {directions && context.isOpen ? (
          <a
            href={directions}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-white px-4 text-sm font-semibold text-green-800 ring-1 ring-green-300 transition-colors hover:bg-green-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700"
          >
            <MapPin aria-hidden className="size-4" />
            {t.directions}
          </a>
        ) : null}
        <OpenAppLink requestId={context.requestId} hint={t.openAppHint} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200 dark:bg-card">
      <div className="flex items-start gap-2">
        <XCircle aria-hidden className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
        <div className="flex flex-col gap-1">
          <p className="text-sm font-semibold text-foreground">{t.declinedTitle}</p>
          <p className="text-sm text-muted-foreground">{t.declinedBody}</p>
        </div>
      </div>
      <OpenAppLink requestId={context.requestId} />
    </div>
  );
}

function OpenAppLink({ requestId, hint }: { requestId: number; hint?: string }) {
  return (
    <div className="flex flex-col gap-1">
      <Link
        href={`/requests/${requestId}`}
        className={cn(
          buttonVariants({ variant: "outline" }),
          "h-11 w-full border-border bg-card text-primary hover:bg-primary-subtle",
        )}
      >
        {messages.emailReply.openApp}
      </Link>
      {hint ? (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Info aria-hidden className="size-3.5" />
          {hint}
        </p>
      ) : null}
    </div>
  );
}

function Notice({
  tone,
  title,
  body,
  action,
}: {
  tone: "neutral";
  title: string;
  body: string;
  action?: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-xl p-4 ring-1",
        tone === "neutral" && "bg-card ring-border",
      )}
    >
      <p className="text-sm font-semibold text-foreground">{title}</p>
      <p className="text-sm text-muted-foreground">{body}</p>
      {action}
    </div>
  );
}

function SignInLink() {
  return (
    <Link
      href="/login"
      className={cn(buttonVariants({ variant: "default" }), "h-11 w-full")}
    >
      {t.signIn}
    </Link>
  );
}
