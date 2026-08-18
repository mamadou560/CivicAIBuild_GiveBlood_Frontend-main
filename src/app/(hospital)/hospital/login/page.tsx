"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Droplets, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
    <section className="mx-auto flex w-full max-w-sm flex-col gap-6 px-4 py-8">
      <div className="flex items-center gap-2 text-red-600">
        <Droplets aria-hidden className="size-6" />
        <span className="text-sm font-semibold">{messages.app.name}</span>
      </div>
      <h1 className="text-2xl font-semibold text-slate-900">
        {messages.hospital.login.title}
      </h1>
    </section>
  );
}

function HospitalLoginInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login, status } = useStaffAuth();
  const redirectTo = sanitizeRedirect(searchParams.get("redirect"));

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { email: "", password: "" },
    mode: "onSubmit",
  });

  React.useEffect(() => {
    if (status === "authenticated") {
      router.replace(redirectTo ?? "/hospital/dashboard");
    }
  }, [status, router, redirectTo]);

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
    <section className="mx-auto flex w-full max-w-sm flex-col gap-6 px-4 py-8">
      <div className="flex items-center gap-2 text-red-600">
        <Droplets aria-hidden className="size-6" />
        <span className="text-sm font-semibold">{messages.app.name}</span>
      </div>

      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold text-slate-900">
          {messages.hospital.login.title}
        </h1>
        <p className="text-sm text-slate-600">
          {messages.hospital.login.subtitle}
        </p>
      </header>

      <form className="flex flex-col gap-4" onSubmit={onSubmit} noValidate>
        {form.formState.errors.root?.message && (
          <p
            role="alert"
            className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 ring-1 ring-red-100"
          >
            {form.formState.errors.root.message}
          </p>
        )}

        <div className="flex flex-col gap-2">
          <Label htmlFor="staff-email">{messages.hospital.login.emailLabel}</Label>
          <Input
            id="staff-email"
            type="email"
            autoComplete="username"
            aria-invalid={Boolean(form.formState.errors.email)}
            aria-describedby={
              form.formState.errors.email ? "staff-email-error" : undefined
            }
            className="h-11"
            {...form.register("email")}
          />
          {form.formState.errors.email && (
            <p id="staff-email-error" className="text-sm text-red-700">
              {form.formState.errors.email.message}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="staff-password">
            {messages.hospital.login.passwordLabel}
          </Label>
          <Input
            id="staff-password"
            type="password"
            autoComplete="current-password"
            aria-invalid={Boolean(form.formState.errors.password)}
            className="h-11"
            {...form.register("password")}
          />
        </div>

        <Button
          type="submit"
          className="h-11"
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
        </Button>
      </form>
    </section>
  );
}

function sanitizeRedirect(value: string | null): string | null {
  if (!value || !value.startsWith("/hospital")) return null;
  if (value.startsWith("//")) return null;
  return value;
}
