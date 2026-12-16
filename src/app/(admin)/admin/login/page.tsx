"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Droplets, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { useAdminAuth } from "@/lib/auth/admin-auth-context";
import { messages } from "@/lib/i18n/messages";
import { signInAdminWithPassword } from "@/lib/supabase/admin-auth";

const formSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

type FormValues = z.infer<typeof formSchema>;

function sanitizeRedirect(value: string | null): string | null {
  if (!value || !value.startsWith("/admin")) return null;
  if (value.startsWith("//") || value.includes("://")) return null;
  if (value.startsWith("/admin/login")) return null;
  return value;
}

export default function AdminLoginPage() {
  return (
    <React.Suspense fallback={<LoginFallback />}>
      <AdminLoginInner />
    </React.Suspense>
  );
}

function LoginFallback() {
  return (
    <section className="surface mx-auto my-8 flex w-[calc(100%-2rem)] max-w-md flex-col gap-6 rounded-3xl p-6 shadow-lg sm:my-[10vh] sm:p-8">
      <div className="flex items-center gap-2 text-red-600">
        <Droplets aria-hidden className="size-6" />
        <span className="text-sm font-semibold">{messages.app.name}</span>
      </div>
      <h1 className="page-title text-slate-900">
        {messages.admin.login.title}
      </h1>
    </section>
  );
}

function AdminLoginInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login } = useAdminAuth();
  const redirectTo = sanitizeRedirect(searchParams.get("redirect"));

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { email: "", password: "" },
    mode: "onSubmit",
  });
  const [passwordReady, setPasswordReady] = React.useState(false);

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const profile = await signInAdminWithPassword(
        values.email,
        values.password,
      );
      login(profile);
      router.replace(redirectTo ?? "/admin/dashboard");
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      if (message === "ADMIN_PROFILE_MISSING") {
        form.setError("email", {
          message: messages.admin.login.profileMissing,
        });
        return;
      }
      if (
        message.toLowerCase().includes("rate") ||
        message.toLowerCase().includes("too many")
      ) {
        form.setError("root", {
          message: messages.admin.login.rateLimited,
        });
        return;
      }
      form.setError("root", {
        message: messages.admin.login.invalidCredentials,
      });
    }
  });

  return (
    <section className="surface mx-auto my-8 flex w-[calc(100%-2rem)] max-w-md flex-col gap-6 rounded-3xl p-6 shadow-lg sm:my-[10vh] sm:p-8">
      <div className="flex items-center gap-2 text-red-600">
        <Droplets aria-hidden className="size-6" />
        <span className="text-sm font-semibold">{messages.app.name}</span>
      </div>

      <header className="flex flex-col gap-2">
        <h1 className="page-title text-slate-900">
          {messages.admin.login.title}
        </h1>
        <p className="text-sm text-slate-600">{messages.admin.login.subtitle}</p>
      </header>

      <form
        className="flex flex-col gap-4"
        onSubmit={onSubmit}
        noValidate
        autoComplete="off"
      >
        {form.formState.errors.root?.message && (
          <p
            role="alert"
            className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 ring-1 ring-red-100"
          >
            {form.formState.errors.root.message}
          </p>
        )}

        <div className="flex flex-col gap-2">
          <Label htmlFor="admin-email">{messages.admin.login.emailLabel}</Label>
          <Input
            id="admin-email"
            type="email"
            autoComplete="off"
            aria-invalid={Boolean(form.formState.errors.email)}
            aria-describedby={
              form.formState.errors.email ? "admin-email-error" : undefined
            }
            className="h-11"
            {...form.register("email")}
          />
          {form.formState.errors.email && (
            <p id="admin-email-error" className="text-sm text-red-700">
              {form.formState.errors.email.message}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="admin-password">
            {messages.admin.login.passwordLabel}
          </Label>
          <PasswordInput
            id="admin-password"
            autoComplete="off"
            readOnly={!passwordReady}
            onFocus={() => setPasswordReady(true)}
            data-1p-ignore="true"
            data-lpignore="true"
            data-bwignore="true"
            data-form-type="other"
            aria-invalid={Boolean(form.formState.errors.password)}
            aria-describedby={
              form.formState.errors.password
                ? "admin-password-error"
                : undefined
            }
            className="h-11"
            {...form.register("password")}
          />
          {form.formState.errors.password && (
            <p id="admin-password-error" className="text-sm text-red-700">
              {form.formState.errors.password.message}
            </p>
          )}
        </div>

        <Button
          type="submit"
          className="h-11 bg-red-600 hover:bg-red-600/90"
          disabled={form.formState.isSubmitting}
        >
          {form.formState.isSubmitting ? (
            <>
              <Loader2 aria-hidden className="mr-2 size-4 animate-spin" />
              {messages.admin.login.submitting}
            </>
          ) : (
            messages.admin.login.submit
          )}
        </Button>
      </form>
    </section>
  );
}
