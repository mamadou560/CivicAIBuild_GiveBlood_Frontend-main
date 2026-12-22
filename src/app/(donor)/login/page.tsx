"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Droplets, Loader2 } from "lucide-react";

import { mapApiErrorToForm } from "@/lib/api/errors";
import { useAuth } from "@/lib/auth/auth-context";
import { email as emailSchema, password as passwordSchema } from "@/lib/validation";
import { messages } from "@/lib/i18n/messages";
import { completePendingDonorProfile } from "@/lib/auth/pending-donor";
import { signInDonorWithPassword } from "@/lib/supabase/auth";
import { toAuthUiError } from "@/lib/supabase/auth-errors";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { cn } from "@/lib/utils";

const loginSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
});
type LoginValues = z.infer<typeof loginSchema>;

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
        className="flex items-center gap-2 text-brand transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        aria-label={`${messages.app.name} — ${messages.nav.home}`}
      >
        <Droplets aria-hidden className="size-6" />
        <span className="text-sm font-semibold">{messages.app.name}</span>
      </Link>
      <h1 className="page-title text-foreground">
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
  const prefillEmail = sanitizePrefillEmail(searchParams.get("email"));

  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: prefillEmail ?? "", password: "" },
    mode: "onSubmit",
  });

  const handleSubmit = form.handleSubmit(async ({ email, password }) => {
    try {
      const session = await signInDonorWithPassword(email, password);
      const nextDonor =
        (await bootstrapSession()) ??
        (await completePendingDonorProfile(session.user.id));
      if (!nextDonor) {
        router.replace("/register?complete=1");
        return;
      }
      login(nextDonor);
      // Full page load: donor pages were prefetched while signed out, and
      // router.replace would reuse that cached redirect to /login.
      window.location.replace(redirectTo ?? "/dashboard");
    } catch (error) {
      const uiError = toAuthUiError(error);
      if (uiError.code === "EMAIL_NOT_CONFIRMED") {
        router.replace(
          `/verify-email?email=${encodeURIComponent(email)}&error=unconfirmed`,
        );
        return;
      }
      if (mapApiErrorToForm(uiError, form.setError)) return;
      if (uiError.code === "UNAUTHENTICATED") {
        form.setError("password", { type: "server", message: uiError.message });
        return;
      }
      toast.error(uiError.message ?? messages.errors.genericBody);
    }
  });

  const emailError = form.formState.errors.email?.message;
  const passwordError = form.formState.errors.password?.message;
  const typedEmail = useWatch({ control: form.control, name: "email" });

  return (
    <section className="mx-auto flex w-full max-w-sm flex-col gap-6 px-4 py-8">
      <header className="flex flex-col gap-2">
        <Link
          href="/"
          className="flex items-center gap-2 text-brand transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          aria-label={`${messages.app.name} — ${messages.nav.home}`}
        >
          <Droplets aria-hidden className="size-6" />
          <span className="text-sm font-semibold">{messages.app.name}</span>
        </Link>
        <h1 className="page-title text-foreground">
          {messages.auth.loginTitle}
        </h1>
        <p className="text-sm text-muted-foreground">{messages.auth.loginSubtitle}</p>
      </header>

      <noscript>
        <p
          role="alert"
          className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-200"
        >
          {messages.auth.jsRequired}
        </p>
      </noscript>

      <form
        method="post"
        action="/login"
        onSubmit={(event) => {
          event.preventDefault();
          void handleSubmit(event);
        }}
        className="flex flex-col gap-5"
        noValidate
      >
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="email">{messages.auth.emailLabel}</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            className="h-11 bg-card aria-invalid:border-border aria-invalid:ring-0"
            aria-invalid={Boolean(emailError) || undefined}
            aria-describedby={emailError ? "email-error" : undefined}
            {...form.register("email")}
          />
          {emailError && (
            <p
              id="email-error"
              role="alert"
              className="text-sm font-medium text-destructive"
            >
              {emailError}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between gap-3">
            <Label htmlFor="password">{messages.auth.passwordLabel}</Label>
            <Link
              href={forgotHref(typedEmail)}
              className="text-sm font-medium text-primary transition-colors hover:text-primary-hover"
            >
              {messages.auth.forgotPasswordLink}
            </Link>
          </div>
          <PasswordInput
            id="password"
            autoComplete="current-password"
            className="h-11 bg-card aria-invalid:border-border aria-invalid:ring-0"
            aria-invalid={Boolean(passwordError) || undefined}
            aria-describedby={passwordError ? "password-error" : undefined}
            {...form.register("password")}
          />
          {passwordError && (
            <p
              id="password-error"
              role="alert"
              className="text-sm font-medium text-destructive"
            >
              {passwordError}
            </p>
          )}
        </div>

        <button
          type="submit"
          className={cn(
            buttonVariants({ variant: "default" }),
            "h-11",
          )}
          disabled={form.formState.isSubmitting}
        >
          {form.formState.isSubmitting ? (
            <>
              <Loader2 aria-hidden className="mr-2 size-4 animate-spin" />
              {messages.auth.signingIn}
            </>
          ) : (
            messages.auth.loginTitle
          )}
        </button>

        <p className="text-center text-sm text-muted-foreground">
          {messages.auth.noAccount}{" "}
          <Link
            href="/register"
            className="font-medium text-primary transition-colors hover:text-primary-hover"
          >
            {messages.auth.registerInstead}
          </Link>
        </p>
      </form>
    </section>
  );
}

function sanitizeRedirect(value: string | null): string | null {
  if (!value) return null;
  if (!value.startsWith("/") || value.startsWith("//")) return null;
  if (value.startsWith("/login")) return null;
  return value;
}

/** Carry a typed email over to the reset form. */
function forgotHref(typed: string | undefined): string {
  const parsed = emailSchema.safeParse(typed ?? "");
  return parsed.success
    ? `/forgot-password?email=${encodeURIComponent(parsed.data)}`
    : "/forgot-password";
}

function sanitizePrefillEmail(value: string | null): string | null {
  if (!value) return null;
  const parsed = emailSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}