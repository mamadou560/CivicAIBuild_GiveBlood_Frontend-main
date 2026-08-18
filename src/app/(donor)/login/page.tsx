"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Droplets, Loader2 } from "lucide-react";

import { ApiError, mapApiErrorToForm } from "@/lib/api/errors";
import { useAuth } from "@/lib/auth/auth-context";
import { phone as phoneSchema } from "@/lib/validation";
import { messages } from "@/lib/i18n/messages";
import { SKIP_OTP_ENABLED } from "@/lib/auth/skip-otp";
import { sendDonorOtp, verifyDonorOtp } from "@/lib/supabase/auth";
import { devPhoneLogin } from "@/lib/supabase/dev-auth";
import { toAuthUiError } from "@/lib/supabase/auth-errors";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { PhoneInput } from "@/components/auth/phone-input";
import { OtpStep } from "@/components/auth/otp-step";

const phoneFormSchema = z.object({ phone: phoneSchema });
type PhoneFormValues = z.infer<typeof phoneFormSchema>;

type Step = "phone" | "otp";

export default function LoginPage() {
  return (
    <React.Suspense fallback={<LoginFallback />}>
      <LoginPageInner />
    </React.Suspense>
  );
}

function LoginFallback() {
  return (
    <section className="mx-auto flex w-full max-w-sm flex-col gap-6 px-4 py-8">
      <Link
        href="/"
        className="flex items-center gap-2 text-red-600 transition-colors hover:text-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500"
        aria-label={`${messages.app.name} — ${messages.nav.home}`}
      >
        <Droplets aria-hidden className="size-6" />
        <span className="text-sm font-semibold">{messages.app.name}</span>
      </Link>
      <h1 className="text-2xl font-semibold text-slate-900">
        {messages.auth.loginTitle}
      </h1>
    </section>
  );
}

function LoginPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login, bootstrapSession } = useAuth();

  const redirectTo = sanitizeRedirect(searchParams.get("redirect"));
  const prefillPhone = sanitizePrefillPhone(searchParams.get("phone"));

  const [step, setStep] = React.useState<Step>("phone");
  const [pendingPhone, setPendingPhone] = React.useState<string>("");
  const [cooldownUntil, setCooldownUntil] = React.useState<number | null>(null);
  const [now, setNow] = React.useState(() => Date.now());

  const form = useForm<PhoneFormValues>({
    resolver: zodResolver(phoneFormSchema),
    defaultValues: { phone: prefillPhone ?? "" },
    mode: "onSubmit",
  });
  const typedPhone = form.watch("phone");
  const registerHref =
    typedPhone && /^\+220\d{7}$/.test(typedPhone)
      ? `/register?phone=${encodeURIComponent(typedPhone)}`
      : "/register";

  React.useEffect(() => {
    if (!cooldownUntil) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [cooldownUntil]);

  const cooldownSeconds =
    cooldownUntil && cooldownUntil > now
      ? Math.ceil((cooldownUntil - now) / 1000)
      : 0;

  const handlePhoneSubmit = form.handleSubmit(async ({ phone }) => {
    try {
      if (SKIP_OTP_ENABLED) {
        await devPhoneLogin(phone);
        // Cookie session from the route handler can lag one tick behind
        // the in-memory browser client — retry before treating as incomplete.
        let donor = await bootstrapSession();
        if (!donor) {
          await new Promise((resolve) => window.setTimeout(resolve, 150));
          donor = await bootstrapSession();
        }
        if (!donor) {
          router.replace(
            `/register?phone=${encodeURIComponent(phone)}&complete=1`,
          );
          return;
        }
        login(donor);
        // Full navigation so middleware + AuthProvider both see auth cookies.
        window.location.assign(redirectTo ?? "/dashboard");
        return;
      }

      await sendDonorOtp(phone);
      setPendingPhone(phone);
      setCooldownUntil(null);
      setStep("otp");
    } catch (error) {
      if (SKIP_OTP_ENABLED && error instanceof Error && error.message === "NOT_REGISTERED") {
        form.setError("phone", {
          type: "server",
          message: messages.auth.notRegistered,
        });
        return;
      }
      const uiError = toAuthUiError(error);
      if (uiError.code === "RATE_LIMITED") {
        const retryAfter = readRetryAfter(uiError) ?? 60;
        setCooldownUntil(() => Date.now() + retryAfter * 1000);
        form.setError("phone", {
          type: "server",
          message: messages.auth.sendRateLimited(retryAfter),
        });
        return;
      }
      if (mapApiErrorToForm(uiError, form.setError)) return;
      toast.error(uiError.message ?? messages.errors.genericBody);
    }
  });

  const handleVerifyOtp = async (otp: string) => {
    await verifyDonorOtp(pendingPhone, otp);
    const donor = await bootstrapSession();
    if (!donor) {
      router.replace(
        `/register?phone=${encodeURIComponent(pendingPhone)}&complete=1`,
      );
      return;
    }
    login(donor);
    router.replace(redirectTo ?? "/dashboard");
  };

  const handleResendOtp = async () => {
    await sendDonorOtp(pendingPhone);
    toast.success("New code sent.");
  };

  const handleChangePhone = () => {
    setStep("phone");
    setPendingPhone("");
    form.clearErrors();
  };

  const phoneError = form.formState.errors.phone?.message;
  const canSubmitPhone = !form.formState.isSubmitting && cooldownSeconds === 0;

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
        <h1 className="text-2xl font-semibold text-slate-900">
          {step === "otp" ? "Confirm your phone" : messages.auth.loginTitle}
        </h1>
        {step === "phone" && (
          <p className="text-sm text-slate-600">{messages.auth.loginSubtitle}</p>
        )}
      </header>

      {step === "phone" && (
        <form
          onSubmit={handlePhoneSubmit}
          className="flex flex-col gap-5"
          noValidate
        >
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="phone">{messages.auth.phoneLabel}</Label>
            <Controller
              control={form.control}
              name="phone"
              render={({ field, fieldState }) => (
                <PhoneInput
                  id="phone"
                  value={field.value}
                  onChange={field.onChange}
                  invalid={Boolean(fieldState.error)}
                  describedBy={phoneError ? "phone-error" : "phone-desc"}
                />
              )}
            />
            <p id="phone-desc" className="text-xs text-slate-500">
              {messages.auth.phoneHelper}
            </p>
            {phoneError && (
              <p
                id="phone-error"
                role="alert"
                className="text-sm font-medium text-destructive"
              >
                {phoneError}
              </p>
            )}
            {cooldownSeconds > 0 && (
              <p
                role="status"
                className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900"
              >
                {messages.auth.sendRateLimited(cooldownSeconds)}
              </p>
            )}
          </div>

          <Button
            type="submit"
            className="h-11 bg-primary text-primary-foreground hover:bg-primary/90"
            disabled={!canSubmitPhone}
          >
            {form.formState.isSubmitting ? (
              <>
                <Loader2 aria-hidden className="mr-2 size-4 animate-spin" />
                Sending…
              </>
            ) : SKIP_OTP_ENABLED ? (
              messages.auth.loginTitle
            ) : (
              messages.auth.sendCode
            )}
          </Button>

          <p className="text-center text-sm text-slate-500">
            {messages.auth.noAccount}{" "}
            <Link
              href={registerHref}
              className="font-medium text-red-600 hover:text-red-700"
            >
              {messages.auth.registerInstead}
            </Link>
          </p>
        </form>
      )}

      {step === "otp" && (
        <div className="flex flex-col gap-4">
          <OtpStep
            phone={pendingPhone}
            onSubmit={handleVerifyOtp}
            onResend={handleResendOtp}
          />
          <button
            type="button"
            onClick={handleChangePhone}
            className="self-start text-sm font-medium text-slate-600 underline-offset-2 hover:text-slate-900 hover:underline"
          >
            {messages.auth.changePhone}
          </button>
        </div>
      )}
    </section>
  );
}

function readRetryAfter(error: ApiError): number | null {
  const raw = error.details?.retry_after?.[0];
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

function sanitizeRedirect(value: string | null): string | null {
  if (!value) return null;
  if (!value.startsWith("/") || value.startsWith("//")) return null;
  if (value.startsWith("/login")) return null;
  return value;
}

function sanitizePrefillPhone(value: string | null): string | null {
  if (!value) return null;
  return /^\+220\d{7}$/.test(value) ? value : null;
}
