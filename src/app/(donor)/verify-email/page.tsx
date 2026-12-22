"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Droplets, Loader2, MailWarning } from "lucide-react";

import { useAuth } from "@/lib/auth/auth-context";
import { completePendingDonorProfile } from "@/lib/auth/pending-donor";
import { messages } from "@/lib/i18n/messages";
import {
  getSession,
  isEmailConfirmed,
  resendDonorVerificationEmail,
  verifyDonorEmailCode,
} from "@/lib/supabase/auth";
import { toAuthUiError } from "@/lib/supabase/auth-errors";
import type { Session } from "@supabase/supabase-js";
import { Button, buttonVariants } from "@/components/ui/button";
import { CodeInput } from "@/components/ui/code-input";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/** Must match Supabase Auth > Email > "Email OTP Length". */
const CODE_LENGTH = 6;

export default function VerifyEmailPage() {
  return (
    <React.Suspense fallback={<VerifyFallback />}>
      <VerifyEmailInner />
    </React.Suspense>
  );
}

function VerifyFallback() {
  return (
    <section className="mx-auto flex w-full max-w-sm flex-col gap-6 px-4 py-8">
      <h1 className="page-title text-slate-900">
        {messages.auth.verifyEmailTitle}
      </h1>
    </section>
  );
}

async function waitForConfirmedSession(attempts = 8) {
  for (let i = 0; i < attempts; i++) {
    const session = await getSession();
    if (session?.user && isEmailConfirmed(session)) return session;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  return null;
}

function VerifyEmailInner() {
  const searchParams = useSearchParams();
  const { login } = useAuth();

  const status = searchParams.get("status");
  const errorKind = searchParams.get("error");
  const emailFromQuery = searchParams.get("email") ?? "";

  const [email, setEmail] = React.useState(emailFromQuery);
  const [code, setCode] = React.useState("");
  const [checkingCode, setCheckingCode] = React.useState(false);
  const [resending, setResending] = React.useState(false);
  const [completing, setCompleting] = React.useState(status === "verified");
  const [banner, setBanner] = React.useState<string | null>(() => {
    if (errorKind === "expired") return messages.auth.verifyEmailExpired;
    if (errorKind === "invalid") return messages.auth.verifyEmailInvalid;
    if (errorKind === "unconfirmed") return messages.auth.emailNotConfirmed;
    if (status === "verified") return messages.auth.verifyEmailSuccess;
    return null;
  });
  const [tone, setTone] = React.useState<"error" | "success">(
    status === "verified" ? "success" : "error",
  );

  /** Create the donors row from the saved sign-up, then open the dashboard. */
  const finish = React.useCallback(
    async (session: Session, isCancelled: () => boolean = () => false) => {
      setCompleting(true);
      setTone("success");
      setBanner(messages.auth.verifyEmailSuccess);

      try {
        const donor = await completePendingDonorProfile(session.user.id);
        if (isCancelled()) return;
        // Full page load, not router.replace: Next prefetched the donor
        // pages while signed out and would reuse that redirect to /login.
        if (donor) {
          login(donor);
          window.location.replace("/dashboard");
          return;
        }
        window.location.replace("/register?complete=1");
      } catch (error) {
        if (isCancelled()) return;
        const uiError = toAuthUiError(error);
        setCompleting(false);
        setTone("error");
        setBanner(uiError.message);
      }
    },
    [login],
  );

  React.useEffect(() => {
    if (errorKind === "expired" || errorKind === "invalid") return;

    let cancelled = false;

    void (async () => {
      const session =
        status === "verified"
          ? await waitForConfirmedSession()
          : await getSession();

      if (cancelled) return;
      if (!session?.user || !isEmailConfirmed(session)) {
        if (status === "verified") {
          setCompleting(false);
          setTone("error");
          setBanner(messages.auth.verifyEmailInvalid);
        }
        return;
      }

      await finish(session, () => cancelled);
    })();

    return () => {
      cancelled = true;
    };
  }, [status, errorKind, finish]);

  const handleVerifyCode = async (submitted: string = code) => {
    if (checkingCode) return;
    const nextEmail = email.trim().toLowerCase();
    const nextCode = submitted.replace(/\D/g, "");
    if (!nextEmail || nextCode.length !== CODE_LENGTH) {
      setTone("error");
      setBanner(messages.auth.verifyCodeMissing);
      return;
    }
    setCheckingCode(true);
    try {
      const session = await verifyDonorEmailCode(nextEmail, nextCode);
      await finish(session);
    } catch (error) {
      const uiError = toAuthUiError(error);
      const badCode = uiError.code === "OTP_EXPIRED" || uiError.code === "OTP_INVALID";
      if (badCode) setCode("");
      setTone("error");
      setBanner(badCode ? messages.auth.verifyCodeInvalid : uiError.message);
    } finally {
      setCheckingCode(false);
    }
  };

  const handleResend = async () => {
    const nextEmail = email.trim().toLowerCase();
    if (!nextEmail) {
      setTone("error");
      setBanner(messages.auth.verifyEmailMissing);
      return;
    }
    setResending(true);
    try {
      await resendDonorVerificationEmail(nextEmail);
      setTone("success");
      setBanner(messages.auth.resendVerificationSent);
      toast.success(messages.auth.resendVerificationSent);
    } catch (error) {
      const uiError = toAuthUiError(error);
      setTone("error");
      setBanner(uiError.message);
      toast.error(uiError.message);
    } finally {
      setResending(false);
    }
  };

  return (
    <section className="mx-auto flex w-full max-w-sm flex-col gap-6 px-4 py-8">
      <header className="flex flex-col gap-2">
        <Link
          href="/"
          className="flex items-center gap-2 text-red-600 transition-colors hover:text-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500"
          aria-label={`${messages.app.name} — ${messages.nav.home}`}
        >
          <Droplets aria-hidden className="size-6" />
          <span className="text-sm font-semibold">{messages.app.name}</span>
        </Link>
        <h1 className="page-title text-slate-900">
          {messages.auth.verifyEmailTitle}
        </h1>
        <p className="text-sm text-slate-600">{messages.auth.verifyEmailBody}</p>
      </header>

      {banner && (
        <p
          role="status"
          className={cn(
            "rounded-lg px-3 py-2 text-sm ring-1",
            tone === "success"
              ? "bg-emerald-50 text-emerald-900 ring-emerald-200"
              : "bg-amber-50 text-amber-900 ring-amber-200",
          )}
        >
          {banner}
        </p>
      )}

      {completing ? (
        <p className="flex items-center gap-2 text-sm text-slate-600">
          <Loader2 aria-hidden className="size-4 animate-spin" />
          {messages.auth.verifyEmailSuccess}
        </p>
      ) : (
        <>
          <form
            className="flex flex-col gap-5"
            onSubmit={(event) => {
              event.preventDefault();
              void handleVerifyCode();
            }}
          >
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="verify-email">{messages.auth.emailLabel}</Label>
              <Input
                id="verify-email"
                type="email"
                autoComplete="email"
                className="h-11"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="verify-code">{messages.auth.verifyCodeLabel}</Label>
              <CodeInput
                id="verify-code"
                length={CODE_LENGTH}
                value={code}
                onChange={setCode}
                onComplete={(full) => void handleVerifyCode(full)}
                disabled={checkingCode}
                aria-describedby="verify-code-helper"
              />
              <p id="verify-code-helper" className="text-xs text-slate-500">
                {messages.auth.verifyCodeHelper}
              </p>
            </div>
            <button
              type="submit"
              className={cn(
                buttonVariants({ variant: "default" }),
                "h-11 bg-primary text-primary-foreground hover:bg-primary/90",
              )}
              disabled={checkingCode}
            >
              {checkingCode ? (
                <>
                  <Loader2 aria-hidden className="mr-2 size-4 animate-spin" />
                  {messages.auth.verifyCodeChecking}
                </>
              ) : (
                messages.auth.verifyCodeSubmit
              )}
            </button>
          </form>

          <div className="flex gap-3 rounded-xl bg-muted/60 p-4 ring-1 ring-border">
            <MailWarning aria-hidden className="mt-0.5 size-5 shrink-0 text-amber-600" />
            <div className="flex flex-col gap-1">
              <p className="text-sm font-medium text-foreground">
                {messages.auth.spamTitle}
              </p>
              <p className="text-sm text-muted-foreground">
                {messages.auth.spamBody}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <p className="text-sm text-slate-600">{messages.auth.resendPrompt}</p>
            <Button
              type="button"
              variant="outline"
              className="h-11"
              disabled={resending}
              onClick={() => void handleResend()}
            >
              {resending ? (
                <>
                  <Loader2 aria-hidden className="mr-2 size-4 animate-spin" />
                  Sending…
                </>
              ) : (
                messages.auth.resendVerification
              )}
            </Button>
          </div>
        </>
      )}

      <p className="text-center text-sm text-slate-500">
        <Link
          href="/login"
          className="font-medium text-red-600 hover:text-red-700"
        >
          {messages.auth.loginTitle}
        </Link>
      </p>
    </section>
  );
}
