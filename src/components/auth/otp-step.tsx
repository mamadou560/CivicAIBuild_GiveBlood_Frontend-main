"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";

import { ApiError } from "@/lib/api/errors";
import { toAuthUiError } from "@/lib/supabase/auth-errors";
import { otpCode } from "@/lib/validation";
import { messages } from "@/lib/i18n/messages";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

const MOCKS_ENABLED = process.env.NEXT_PUBLIC_USE_MOCKS === "true";
const DEV_MOCK_OTP = "482910";

const schema = z.object({ otp: otpCode });
type OtpFormValues = z.infer<typeof schema>;

export interface OtpStepProps {
  phone: string;
  onSubmit: (otp: string) => Promise<void>;
  onResend: () => Promise<void>;
  submitLabel?: string;
}

interface OtpState {
  attemptsRemaining: number | null;
  expired: boolean;
  cooldownUntil: number | null;
  formError: string | null;
}

const INITIAL_STATE: OtpState = {
  attemptsRemaining: null,
  expired: false,
  cooldownUntil: null,
  formError: null,
};

export function OtpStep({ phone, onSubmit, onResend, submitLabel }: OtpStepProps) {
  const [state, setState] = React.useState<OtpState>(INITIAL_STATE);
  const [resending, setResending] = React.useState(false);
  const [now, setNow] = React.useState(() => Date.now());

  const form = useForm<OtpFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { otp: "" },
    mode: "onSubmit",
  });

  React.useEffect(() => {
    if (!state.cooldownUntil) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [state.cooldownUntil]);

  const cooldownSeconds =
    state.cooldownUntil && state.cooldownUntil > now
      ? Math.ceil((state.cooldownUntil - now) / 1000)
      : 0;

  const canResend = !resending && cooldownSeconds === 0;

  const handleVerify = form.handleSubmit(async ({ otp }) => {
    setState((prev) => ({ ...prev, formError: null }));
    try {
      await onSubmit(otp);
    } catch (error) {
      const uiError = toAuthUiError(error);
      if (uiError.code === "OTP_INVALID") {
          const remaining = readAttemptsRemaining(uiError);
          setState((prev) => ({
            ...prev,
            attemptsRemaining: remaining,
            expired: false,
            formError: remaining === 0 ? messages.auth.rateLimited : messages.auth.otpInvalid,
          }));
          form.setError("otp", {
            type: "server",
            message: messages.auth.otpInvalid,
          });
          form.setValue("otp", "");
          return;
        }
        if (uiError.code === "OTP_EXPIRED") {
          setState((prev) => ({
            ...prev,
            expired: true,
            formError: messages.auth.otpExpired,
          }));
          form.setError("otp", {
            type: "server",
            message: messages.auth.otpExpired,
          });
          return;
        }
        if (uiError.code === "RATE_LIMITED") {
          const retryAfter = readRetryAfter(uiError) ?? 60;
          setState((prev) => ({
            ...prev,
            cooldownUntil: Date.now() + retryAfter * 1000,
            formError: messages.auth.rateLimited,
          }));
          return;
        }
        setState((prev) => ({
          ...prev,
          formError: uiError.message ?? messages.errors.genericBody,
        }));
    }
  });

  const handleResend = async () => {
    if (!canResend) return;
    setResending(true);
    setState((prev) => ({
      ...prev,
      formError: null,
      expired: false,
      attemptsRemaining: null,
    }));
    try {
      await onResend();
      form.setValue("otp", "");
      form.clearErrors("otp");
    } catch (error) {
      const uiError = toAuthUiError(error);
      if (uiError.code === "RATE_LIMITED") {
        const retryAfter = readRetryAfter(uiError) ?? 60;
        setState((prev) => ({
          ...prev,
          cooldownUntil: Date.now() + retryAfter * 1000,
          formError: messages.auth.rateLimited,
        }));
      } else {
        setState((prev) => ({
          ...prev,
          formError: uiError.message ?? messages.errors.genericBody,
        }));
      }
    } finally {
      setResending(false);
    }
  };

  const descriptionId = "otp-step-description";
  const errorId = "otp-step-error";
  const hintId = "otp-step-hint";
  const describedBy = [descriptionId, state.formError ? errorId : null, hintId]
    .filter(Boolean)
    .join(" ");

  return (
    <form
      onSubmit={handleVerify}
      className="flex flex-col gap-4"
      noValidate
      aria-describedby={descriptionId}
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="otp">{messages.auth.otpLabel}</Label>
        <Input
          id="otp"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          placeholder="••••••"
          className="h-11 text-center text-lg font-semibold tracking-[0.4em]"
          aria-describedby={describedBy}
          aria-invalid={Boolean(form.formState.errors.otp) || undefined}
          {...form.register("otp")}
        />
        <p id={descriptionId} className="text-sm text-slate-600">
          We sent a 6-digit code to{" "}
          <span className="font-medium text-slate-900">{phone}</span>.
        </p>
        {MOCKS_ENABLED && (
          <p
            className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900"
            role="note"
          >
            Dev mock: any code fails except{" "}
            <button
              type="button"
              onClick={() => form.setValue("otp", DEV_MOCK_OTP)}
              className="font-mono font-semibold underline underline-offset-2 hover:text-amber-950"
            >
              {DEV_MOCK_OTP}
            </button>
            . Click to fill.
          </p>
        )}
        {state.formError && (
          <p id={errorId} role="alert" className="text-sm font-medium text-destructive">
            {state.formError}
          </p>
        )}
        {form.formState.errors.otp && !state.formError && (
          <p id={errorId} role="alert" className="text-sm font-medium text-destructive">
            {form.formState.errors.otp.message}
          </p>
        )}
        <p id={hintId} className={cn("text-xs text-slate-500")}>
          {state.attemptsRemaining !== null && state.attemptsRemaining > 0 && (
            <>{messages.auth.attemptsRemaining(state.attemptsRemaining)}</>
          )}
        </p>
      </div>

      <Button
        type="submit"
        className="h-11 bg-primary text-primary-foreground hover:bg-primary/90"
        disabled={form.formState.isSubmitting}
      >
        {form.formState.isSubmitting ? (
          <>
            <Loader2 aria-hidden className="mr-2 size-4 animate-spin" />
            Verifying…
          </>
        ) : (
          submitLabel ?? messages.auth.verify
        )}
      </Button>

      <div className="flex items-center justify-between text-sm">
        <span className="text-slate-500">
          {cooldownSeconds > 0
            ? `Resend available in ${cooldownSeconds}s`
            : "Didn't get the code?"}
        </span>
        <button
          type="button"
          onClick={handleResend}
          disabled={!canResend}
          className="font-medium text-red-600 hover:text-red-700 disabled:cursor-not-allowed disabled:text-slate-400"
        >
          {resending ? "Sending…" : messages.auth.resendCode}
        </button>
      </div>
    </form>
  );
}

function readAttemptsRemaining(error: ApiError): number | null {
  const raw = error.details?.attempts_remaining?.[0];
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

function readRetryAfter(error: ApiError): number | null {
  const raw = error.details?.retry_after?.[0];
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}
