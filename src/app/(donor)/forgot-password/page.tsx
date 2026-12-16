"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Droplets, Loader2, MailCheck } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { messages } from "@/lib/i18n/messages";
import { sendDonorPasswordReset } from "@/lib/supabase/auth";
import { toAuthUiError } from "@/lib/supabase/auth-errors";
import { email as emailSchema } from "@/lib/validation";
import { cn } from "@/lib/utils";

const forgotSchema = z.object({ email: emailSchema });
type ForgotValues = z.infer<typeof forgotSchema>;

export default function ForgotPasswordPage() {
  return (
    <React.Suspense fallback={<PageHeader />}>
      <ForgotPasswordInner />
    </React.Suspense>
  );
}

function PageHeader({ subtitle }: { subtitle?: string }) {
  return (
    <header className="flex flex-col gap-2">
      <Link
        href="/"
        className="flex items-center gap-2 text-brand transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        aria-label={`${messages.app.name} — ${messages.nav.home}`}
      >
        <Droplets aria-hidden className="size-6" />
        <span className="text-sm font-semibold">{messages.app.name}</span>
      </Link>
      <h1 className="page-title text-foreground">{messages.auth.forgotTitle}</h1>
      {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
    </header>
  );
}

function ForgotPasswordInner() {
  const searchParams = useSearchParams();
  const prefill = emailSchema.safeParse(searchParams.get("email") ?? "");
  const [sentTo, setSentTo] = React.useState<string | null>(null);

  const form = useForm<ForgotValues>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: prefill.success ? prefill.data : "" },
    mode: "onSubmit",
  });

  const handleSubmit = form.handleSubmit(async ({ email }) => {
    try {
      await sendDonorPasswordReset(email);
      setSentTo(email);
    } catch (error) {
      const uiError = toAuthUiError(error);
      toast.error(uiError.message ?? messages.errors.genericBody);
    }
  });

  const emailError = form.formState.errors.email?.message;

  if (sentTo) {
    return (
      <section className="mx-auto flex w-full max-w-sm flex-col gap-6 px-4 py-8">
        <PageHeader />
        <div
          role="status"
          className="flex flex-col gap-3 rounded-md border border-border bg-card p-5"
        >
          <p className="flex items-center gap-2 font-semibold text-foreground">
            <MailCheck aria-hidden className="size-5 text-brand" />
            {messages.auth.forgotSentTitle}
          </p>
          <p className="text-sm text-muted-foreground">
            {messages.auth.forgotSentBody(sentTo)}
          </p>
        </div>
        <div className="flex flex-col gap-3">
          <Link
            href={`/login?email=${encodeURIComponent(sentTo)}`}
            className={cn(buttonVariants({ variant: "default" }), "h-11")}
          >
            {messages.auth.backToSignIn}
          </Link>
          <button
            type="button"
            onClick={() => setSentTo(null)}
            className={cn(buttonVariants({ variant: "outline" }), "h-11")}
          >
            {messages.auth.forgotTryAgain}
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto flex w-full max-w-sm flex-col gap-6 px-4 py-8">
      <PageHeader subtitle={messages.auth.forgotSubtitle} />

      <form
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

        <button
          type="submit"
          className={cn(buttonVariants({ variant: "default" }), "h-11")}
          disabled={form.formState.isSubmitting}
        >
          {form.formState.isSubmitting ? (
            <>
              <Loader2 aria-hidden className="mr-2 size-4 animate-spin" />
              {messages.auth.forgotSending}
            </>
          ) : (
            messages.auth.forgotSubmit
          )}
        </button>

        <p className="text-center text-sm">
          <Link
            href="/login"
            className="font-medium text-primary transition-colors hover:text-primary-hover"
          >
            {messages.auth.backToSignIn}
          </Link>
        </p>
      </form>
    </section>
  );
}
