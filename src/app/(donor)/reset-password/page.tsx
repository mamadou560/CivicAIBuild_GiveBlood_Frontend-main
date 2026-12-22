"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Droplets, Loader2 } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { useAuth } from "@/lib/auth/auth-context";
import { messages } from "@/lib/i18n/messages";
import { createClient } from "@/lib/supabase/client";
import { updateDonorPassword } from "@/lib/supabase/auth";
import { toAuthUiError } from "@/lib/supabase/auth-errors";
import { password as passwordSchema } from "@/lib/validation";
import { cn } from "@/lib/utils";

const resetSchema = z
  .object({
    password: passwordSchema,
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, {
    path: ["confirm"],
    message: messages.auth.passwordsDontMatch,
  });
type ResetValues = z.infer<typeof resetSchema>;

type LinkState = "checking" | "ready" | "invalid";

export default function ResetPasswordPage() {
  return (
    <React.Suspense fallback={<Shell><Checking /></Shell>}>
      <ResetPasswordInner />
    </React.Suspense>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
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
        <h1 className="page-title text-foreground">{messages.auth.resetTitle}</h1>
      </header>
      {children}
    </section>
  );
}

function Checking() {
  return (
    <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
      <Loader2 aria-hidden className="size-4 animate-spin" />
      {messages.auth.resetChecking}
    </p>
  );
}

function ResetPasswordInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login, bootstrapSession } = useAuth();
  const linkError = searchParams.get("error");
  const [state, setState] = React.useState<LinkState>(
    linkError ? "invalid" : "checking",
  );

  React.useEffect(() => {
    if (linkError) return;
    let cancelled = false;
    void createClient()
      .auth.getSession()
      .then(({ data }) => {
        if (!cancelled) setState(data.session ? "ready" : "invalid");
      });
    return () => {
      cancelled = true;
    };
  }, [linkError]);

  const form = useForm<ResetValues>({
    resolver: zodResolver(resetSchema),
    defaultValues: { password: "", confirm: "" },
    mode: "onSubmit",
  });

  const handleSubmit = form.handleSubmit(async ({ password }) => {
    try {
      await updateDonorPassword(password);
      toast.success(messages.auth.resetSuccess);
      const donor = await bootstrapSession();
      if (donor) {
        login(donor);
        // Full page load: donor pages were prefetched while signed out, and
        // router.replace would reuse that cached redirect to /login.
        window.location.replace("/dashboard");
      } else {
        router.replace("/register?complete=1");
      }
    } catch (error) {
      const raw = error instanceof Error ? error.message.toLowerCase() : "";
      if (raw.includes("different from the old") || raw.includes("same_password")) {
        form.setError("password", { type: "server", message: messages.auth.resetSamePassword });
        return;
      }
      if (raw.includes("session") || raw.includes("jwt")) {
        setState("invalid");
        return;
      }
      const uiError = toAuthUiError(error);
      toast.error(uiError.message ?? messages.errors.genericBody);
    }
  });

  if (state === "checking") {
    return (
      <Shell>
        <Checking />
      </Shell>
    );
  }

  if (state === "invalid") {
    return (
      <Shell>
        <p
          role="alert"
          className="rounded-md border border-border bg-card px-4 py-3 text-sm text-muted-foreground"
        >
          {messages.auth.resetLinkInvalid}
        </p>
        <Link
          href="/forgot-password"
          className={cn(buttonVariants({ variant: "default" }), "h-11")}
        >
          {messages.auth.resetRequestNew}
        </Link>
      </Shell>
    );
  }

  const passwordError = form.formState.errors.password?.message;
  const confirmError = form.formState.errors.confirm?.message;

  return (
    <Shell>
      <p className="-mt-4 text-sm text-muted-foreground">{messages.auth.resetSubtitle}</p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void handleSubmit(event);
        }}
        className="flex flex-col gap-5"
        noValidate
      >
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="new-password">{messages.auth.newPasswordLabel}</Label>
          <PasswordInput
            id="new-password"
            autoComplete="new-password"
            className="h-11 bg-card aria-invalid:border-border aria-invalid:ring-0"
            aria-invalid={Boolean(passwordError) || undefined}
            aria-describedby={passwordError ? "new-password-error" : undefined}
            {...form.register("password")}
          />
          {passwordError && (
            <p id="new-password-error" role="alert" className="text-sm font-medium text-destructive">
              {passwordError}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="confirm-password">{messages.auth.confirmPasswordLabel}</Label>
          <PasswordInput
            id="confirm-password"
            autoComplete="new-password"
            className="h-11 bg-card aria-invalid:border-border aria-invalid:ring-0"
            aria-invalid={Boolean(confirmError) || undefined}
            aria-describedby={confirmError ? "confirm-password-error" : undefined}
            {...form.register("confirm")}
          />
          {confirmError && (
            <p id="confirm-password-error" role="alert" className="text-sm font-medium text-destructive">
              {confirmError}
            </p>
          )}
        </div>

        <button
          type="submit"
          className={cn(buttonVariants({ variant: "default" }), "h-11")}
          disabled={form.formState.isSubmitting}
        >
          {form.formState.isSubmitting ? (
            <>
              <Loader2 aria-hidden className="mr-2 size-4 animate-spin" />
              {messages.auth.resetSaving}
            </>
          ) : (
            messages.auth.resetSubmit
          )}
        </button>
      </form>
    </Shell>
  );
}
