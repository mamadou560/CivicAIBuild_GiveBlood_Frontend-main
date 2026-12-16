"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Droplets, Loader2 } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { useStaffAuth } from "@/lib/auth/staff-auth-context";
import { messages } from "@/lib/i18n/messages";
import { signInStaffWithPassword } from "@/lib/supabase/staff-auth";

const formSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

type FormValues = z.infer<typeof formSchema>;

export default function HospitalLoginPage() {
  return (
    <React.Suspense fallback={<LoginFallback />}>
      <HospitalLoginInner />
    </React.Suspense>
  );
}

function LoginFallback() {
  return (
    <div className="min-h-dvh">
      <section className="surface mx-auto my-8 flex w-[calc(100%-2rem)] max-w-sm flex-col gap-6 rounded-3xl p-6 shadow-lg sm:my-[10vh] sm:p-8">
        <div className="flex items-center gap-2 text-brand">
          <Droplets aria-hidden className="size-6" />
          <span className="text-sm font-semibold">{messages.app.name}</span>
        </div>
        <h1 className="page-title text-foreground">
          {messages.hospital.login.title}
        </h1>
      </section>
    </div>
  );
}

function HospitalLoginInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login } = useStaffAuth();
  const redirectTo = sanitizeRedirect(searchParams.get("redirect"));

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { email: "", password: "" },
    mode: "onSubmit",
  });
  const [passwordReady, setPasswordReady] = React.useState(false);

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const profile = await signInStaffWithPassword(
        values.email,
        values.password,
      );
      login(profile);
      router.replace(redirectTo ?? "/hospital/dashboard");
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      if (message === "STAFF_PROFILE_MISSING") {
        form.setError("email", {
          message: messages.hospital.login.profileMissing,
        });
        return;
      }
      if (
        message.toLowerCase().includes("rate") ||
        message.toLowerCase().includes("too many")
      ) {
        form.setError("root", {
          message: messages.hospital.login.rateLimited,
        });
        return;
      }
      form.setError("root", {
        message: messages.hospital.login.invalidCredentials,
      });
      toast.error(messages.errors.genericTitle, {
        description: messages.hospital.login.invalidCredentials,
      });
    }
  });

  return (
    <div className="min-h-dvh">
      <section className="surface mx-auto my-8 flex w-[calc(100%-2rem)] max-w-sm flex-col gap-6 rounded-3xl p-6 shadow-lg sm:my-[10vh] sm:p-8">
        <header className="flex flex-col gap-2">
          <div className="flex items-center gap-2 text-brand">
            <Droplets aria-hidden className="size-6" />
            <span className="text-sm font-semibold">{messages.app.name}</span>
          </div>
          <h1 className="page-title text-foreground">
            {messages.hospital.login.title}
          </h1>
          <p className="text-sm text-muted-foreground">
            {messages.hospital.login.subtitle}
          </p>
        </header>

        <form
          className="flex flex-col gap-5"
          autoComplete="off"
          onSubmit={(event) => {
            event.preventDefault();
            void onSubmit(event);
          }}
          noValidate
        >
          {form.formState.errors.root?.message && (
            <p
              role="alert"
              className="rounded-lg bg-emergency-light px-3 py-2 text-sm font-medium text-destructive ring-1 ring-destructive/20"
            >
              {form.formState.errors.root.message}
            </p>
          )}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="staff-email">{messages.hospital.login.emailLabel}</Label>
            <Input
              id="staff-email"
              type="email"
              autoComplete="off"
              aria-invalid={Boolean(form.formState.errors.email) || undefined}
              aria-describedby={
                form.formState.errors.email ? "staff-email-error" : undefined
              }
              className="h-11 bg-card aria-invalid:border-border aria-invalid:ring-0"
              {...form.register("email")}
            />
            {form.formState.errors.email && (
              <p
                id="staff-email-error"
                role="alert"
                className="text-sm font-medium text-destructive"
              >
                {form.formState.errors.email.message}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="staff-password">
              {messages.hospital.login.passwordLabel}
            </Label>
            <PasswordInput
              id="staff-password"
              autoComplete="off"
              readOnly={!passwordReady}
              onFocus={() => setPasswordReady(true)}
              data-1p-ignore="true"
              data-lpignore="true"
              data-bwignore="true"
              data-form-type="other"
              aria-invalid={Boolean(form.formState.errors.password) || undefined}
              aria-describedby={
                form.formState.errors.password
                  ? "staff-password-error"
                  : undefined
              }
              className="h-11 bg-card aria-invalid:border-border aria-invalid:ring-0"
              {...form.register("password")}
            />
            {form.formState.errors.password && (
              <p
                id="staff-password-error"
                role="alert"
                className="text-sm font-medium text-destructive"
              >
                {form.formState.errors.password.message}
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
                {messages.hospital.login.submit}
              </>
            ) : (
              messages.hospital.login.submit
            )}
          </button>
        </form>
      </section>
    </div>
  );
}

function sanitizeRedirect(value: string | null): string | null {
  if (!value || !value.startsWith("/hospital")) return null;
  if (value.startsWith("//")) return null;
  return value;
}
