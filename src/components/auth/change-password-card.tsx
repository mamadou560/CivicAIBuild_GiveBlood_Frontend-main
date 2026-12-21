"use client";

import { useForm, type UseFormRegisterReturn } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { toast } from "sonner";
import { z } from "zod";
import { KeyRound, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { messages } from "@/lib/i18n/messages";
import { password as passwordSchema } from "@/lib/validation";
import { cn } from "@/lib/utils";

const schema = z
  .object({
    current: z.string().min(1, messages.auth.currentPasswordWrong),
    password: passwordSchema,
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, {
    path: ["confirm"],
    message: messages.auth.passwordsDontMatch,
  })
  .refine((v) => v.password !== v.current, {
    path: ["password"],
    message: messages.auth.resetSamePassword,
  });

type Values = z.infer<typeof schema>;

class WrongCurrentPassword extends Error {}
class SamePassword extends Error {}

/**
 * Change-password form for the staff and admin portals. Each portal keeps its
 * own Supabase client (separate session storage), so the caller passes it in.
 */
export function ChangePasswordCard({
  email,
  getClient,
  className,
}: {
  email: string;
  getClient: () => Pick<SupabaseClient, "auth">;
  className?: string;
}) {
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { current: "", password: "", confirm: "" },
  });

  const mutation = useMutation({
    mutationFn: async (values: Values) => {
      const supabase = getClient();
      const check = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password: values.current,
      });
      if (check.error) throw new WrongCurrentPassword(check.error.message);

      const { error } = await supabase.auth.updateUser({
        password: values.password,
      });
      if (error) {
        const raw = `${error.message} ${error.code ?? ""}`.toLowerCase();
        if (raw.includes("different from the old") || raw.includes("same_password")) {
          throw new SamePassword(error.message);
        }
        throw error;
      }
    },
    onSuccess: () => {
      toast.success(messages.auth.changePasswordSuccess);
      form.reset();
    },
    onError: (error) => {
      if (error instanceof WrongCurrentPassword) {
        form.setError("current", { message: messages.auth.currentPasswordWrong });
        return;
      }
      if (error instanceof SamePassword) {
        form.setError("password", { message: messages.auth.resetSamePassword });
        return;
      }
      toast.error(messages.auth.changePasswordError, {
        description:
          error instanceof Error ? error.message : messages.errors.genericBody,
      });
    },
  });

  const { errors } = form.formState;

  return (
    <form
      noValidate
      className={cn(
        "flex flex-col gap-4 rounded-xl border border-border bg-card p-4 shadow-sm sm:p-6",
        className,
      )}
      onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
    >
      <div>
        <h2 className="flex items-center gap-2 text-lg font-semibold text-foreground">
          <KeyRound aria-hidden className="size-4 text-muted-foreground" />
          {messages.auth.changePasswordTitle}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {messages.auth.changePasswordHint}
        </p>
      </div>

      {/* Lets password managers pair the new password with this account. */}
      <input
        type="email"
        name="username"
        autoComplete="username"
        value={email}
        readOnly
        hidden
      />

      <PasswordField
        id="change-current"
        label={messages.auth.currentPasswordLabel}
        autoComplete="current-password"
        error={errors.current?.message}
        registration={form.register("current")}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <PasswordField
          id="change-new"
          label={messages.auth.newPasswordLabel}
          autoComplete="new-password"
          error={errors.password?.message}
          registration={form.register("password")}
        />
        <PasswordField
          id="change-confirm"
          label={messages.auth.confirmPasswordLabel}
          autoComplete="new-password"
          error={errors.confirm?.message}
          registration={form.register("confirm")}
        />
      </div>

      <Button
        type="submit"
        className="h-11 w-full sm:w-fit"
        disabled={mutation.isPending}
      >
        {mutation.isPending ? (
          <Loader2 aria-hidden className="mr-2 size-4 animate-spin" />
        ) : null}
        {mutation.isPending
          ? messages.auth.changePasswordSaving
          : messages.auth.changePasswordSubmit}
      </Button>
    </form>
  );
}

function PasswordField({
  id,
  label,
  autoComplete,
  error,
  registration,
}: {
  id: string;
  label: string;
  autoComplete: string;
  error?: string;
  registration: UseFormRegisterReturn;
}) {
  const errorId = `${id}-error`;
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <PasswordInput
        id={id}
        autoComplete={autoComplete}
        className="h-11 bg-card text-foreground aria-invalid:bg-card"
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        {...registration}
      />
      {error ? (
        <p id={errorId} className="text-sm text-emergency">
          {error}
        </p>
      ) : null}
    </div>
  );
}
