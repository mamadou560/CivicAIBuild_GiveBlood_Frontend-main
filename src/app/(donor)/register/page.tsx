"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm, useWatch, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Droplets, Loader2 } from "lucide-react";

import { useAuth } from "@/lib/auth/auth-context";
import { savePendingDonor, clearPendingDonor } from "@/lib/auth/pending-donor";
import {
  getSession,
  isEmailConfirmed,
  signOutDonor,
  signUpDonorWithEmail,
} from "@/lib/supabase/auth";
import { toAuthUiError } from "@/lib/supabase/auth-errors";
import { createDonorProfile } from "@/lib/supabase/donor-auth";
import {
  age as ageSchema,
  bloodTypeWithUnknown,
  cityName,
  email as emailSchema,
  gender as genderSchema,
  password as passwordSchema,
  phone as phoneSchema,
} from "@/lib/validation";
import { BLOOD_TYPES } from "@/lib/constants/blood-types";
import { CITIES } from "@/lib/constants/cities";
import { messages } from "@/lib/i18n/messages";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PhoneInput } from "@/components/auth/phone-input";
import { GpsPrompt, type GpsCoords } from "@/components/auth/gps-prompt";
import { cn } from "@/lib/utils";

const profileFields = {
  name: z
    .string()
    .trim()
    .min(2, "Enter your full name.")
    .max(120, "Name is too long."),
  phone: phoneSchema,
  age: ageSchema,
  unknownBloodType: z.boolean(),
  blood_type: bloodTypeWithUnknown,
  city: cityName,
  gender: genderSchema,
  consent: z.boolean().refine((v) => v === true, {
    message: "We need your consent to send you donation alerts.",
  }),
};

const registerSchema = z
  .object({
    ...profileFields,
    email: emailSchema,
    password: passwordSchema,
  })
  .refine((v) => v.unknownBloodType || v.blood_type !== "unknown", {
    path: ["blood_type"],
    message: "Select your blood type or check the box below.",
  });

const completeSchema = z
  .object({
    ...profileFields,
    email: z.string().optional(),
    password: z.string().optional(),
  })
  .refine((v) => v.unknownBloodType || v.blood_type !== "unknown", {
    path: ["blood_type"],
    message: "Select your blood type or check the box below.",
  });

type RegisterFormInput = z.input<typeof registerSchema> | z.input<typeof completeSchema>;
type RegisterFormOutput = z.output<typeof registerSchema> | z.output<typeof completeSchema>;

type Step = "form" | "gps";

function signInHref(email?: string | null): string {
  const params = new URLSearchParams({ redirect: "/dashboard" });
  if (email) params.set("email", email);
  return `/login?${params.toString()}`;
}

function sanitizePrefillPhone(value: string | null): string | null {
  if (!value) return null;
  return /^\+220\d{7}$/.test(value) ? value : null;
}

export default function RegisterPage() {
  return (
    <React.Suspense fallback={<RegisterFallback />}>
      <RegisterPageInner />
    </React.Suspense>
  );
}

function RegisterFallback() {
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
        {messages.register.title}
      </h1>
    </section>
  );
}

function RegisterPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login } = useAuth();
  const prefillPhone = sanitizePrefillPhone(searchParams.get("phone"));
  const completing = searchParams.get("complete") === "1";
  const [step, setStep] = React.useState<Step>("form");
  const [pendingForm, setPendingForm] = React.useState<RegisterFormOutput | null>(
    null,
  );
  const [conflict, setConflict] = React.useState<string | null>(null);
  const [emailTaken, setEmailTaken] = React.useState<string | null>(null);

  const form = useForm<RegisterFormInput, unknown, RegisterFormOutput>({
    resolver: zodResolver(completing ? completeSchema : registerSchema),
    mode: "onBlur",
    defaultValues: {
      name: "",
      email: "",
      password: "",
      phone: prefillPhone ?? "",
      age: "",
      unknownBloodType: false,
      blood_type: "unknown",
      city: "",
      gender: "female",
      consent: false,
    },
  });

  const unknownBloodType = useWatch({
    control: form.control,
    name: "unknownBloodType",
  });
  const currentPhone = useWatch({ control: form.control, name: "phone" });
  const currentEmail = useWatch({ control: form.control, name: "email" });

  const handleFormSubmit = form.handleSubmit(async (values) => {
    setConflict(null);
    setEmailTaken(null);
    setPendingForm(values);
    setStep("gps");
  });

  const handleGpsDecision = async (coords: GpsCoords | null) => {
    if (!pendingForm) {
      toast.error(messages.errors.genericBody);
      setStep("form");
      return;
    }

    const bodyBloodType = pendingForm.unknownBloodType
      ? "unknown"
      : pendingForm.blood_type;
    const profileInput = {
      name: pendingForm.name.trim(),
      email: pendingForm.email?.trim().toLowerCase() || null,
      phone: pendingForm.phone,
      bloodType: bodyBloodType,
      age: pendingForm.age,
      gender: pendingForm.gender,
      city: pendingForm.city,
      latitude: coords?.latitude ?? null,
      longitude: coords?.longitude ?? null,
      notificationPref: "email" as const,
    };

    try {
      if (completing) {
        const session = await getSession();
        if (!session?.user || !isEmailConfirmed(session)) {
          router.replace("/verify-email");
          return;
        }
        const donor = await createDonorProfile({
          authUserId: session.user.id,
          ...profileInput,
          email: profileInput.email ?? session.user.email ?? null,
        });
        login(donor);
        // Full page load: donor pages were prefetched while signed out, and
        // router.replace would reuse that cached redirect to /login.
        window.location.replace("/dashboard");
        return;
      }

      if (!pendingForm.email || !pendingForm.password) {
        toast.error(messages.errors.genericBody);
        setStep("form");
        return;
      }

      await signOutDonor();
      const signedUp = await signUpDonorWithEmail(
        pendingForm.email,
        pendingForm.password,
        profileInput,
      );

      savePendingDonor({
        ...profileInput,
        email: pendingForm.email,
      });

      if (signedUp.session?.user && isEmailConfirmed(signedUp.session)) {
        const donor = await createDonorProfile({
          authUserId: signedUp.session.user.id,
          ...profileInput,
          email: pendingForm.email,
        });
        clearPendingDonor();
        login(donor);
        // Full page load: donor pages were prefetched while signed out, and
        // router.replace would reuse that cached redirect to /login.
        window.location.replace("/dashboard");
        return;
      }

      router.replace(
        `/verify-email?email=${encodeURIComponent(pendingForm.email ?? "")}`,
      );
    } catch (error) {
      const uiError = toAuthUiError(error);
      if (uiError.code === "CONFLICT") {
        if (uiError.details?.email) {
          form.setError("email", { type: "server", message: uiError.message });
          setEmailTaken((pendingForm.email ?? "").trim().toLowerCase());
        } else {
          form.setError("phone", { type: "server", message: uiError.message });
          setConflict(pendingForm.phone);
        }
        setStep("form");
        return;
      }
      toast.error(uiError.message ?? messages.errors.genericBody);
      setStep("form");
    }
  };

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
          {messages.register.title}
        </h1>
        {step === "form" && (
          <p className="text-sm text-muted-foreground">
            Register once. We&apos;ll alert you when someone nearby needs your
            blood type.
          </p>
        )}
      </header>

      {step === "form" && (
        <form
          onSubmit={handleFormSubmit}
          className="flex flex-col gap-5"
          noValidate
        >
          <Field
            label={messages.register.nameLabel}
            id="name"
            error={form.formState.errors.name?.message}
          >
            <Input
              id="name"
              autoComplete="name"
              className="h-11"
              aria-invalid={Boolean(form.formState.errors.name) || undefined}
              {...form.register("name")}
            />
          </Field>

          {!completing && (
            <>
              <Field
                label={messages.register.emailLabel}
                id="email"
                description={messages.auth.emailHelper}
                error={
                  emailTaken &&
                  (currentEmail ?? "").trim().toLowerCase() === emailTaken
                    ? undefined
                    : form.formState.errors.email?.message
                }
              >
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  className="h-11"
                  aria-invalid={Boolean(form.formState.errors.email) || undefined}
                  {...form.register("email", {
                    onChange: (event) => {
                      if (
                        emailTaken &&
                        String(event.target.value ?? "").trim().toLowerCase() !==
                          emailTaken
                      ) {
                        setEmailTaken(null);
                      }
                    },
                  })}
                />
              </Field>
              {emailTaken &&
                (currentEmail ?? "").trim().toLowerCase() === emailTaken && (
                <p
                  id="email-error"
                  role="alert"
                  className="-mt-3 text-sm font-medium text-destructive"
                >
                  {messages.auth.duplicateEmail}{" "}
                  <Link
                    href={signInHref(emailTaken)}
                    className="underline underline-offset-2"
                  >
                    {messages.auth.loginInstead}
                  </Link>
                </p>
              )}

              <Field
                label={messages.register.passwordLabel}
                id="password"
                description={messages.auth.passwordHelper}
                error={form.formState.errors.password?.message}
              >
                <PasswordInput
                  id="password"
                  autoComplete="new-password"
                  className="h-11"
                  aria-invalid={
                    Boolean(form.formState.errors.password) || undefined
                  }
                  {...form.register("password")}
                />
              </Field>
            </>
          )}

          <Field
            label={messages.auth.phoneLabel}
            id="phone"
            description={messages.auth.phoneHelper}
            error={
              form.formState.errors.phone?.message
                ? conflict && conflict === currentPhone
                  ? undefined
                  : form.formState.errors.phone.message
                : undefined
            }
          >
            <Controller
              control={form.control}
              name="phone"
              render={({ field, fieldState }) => (
                <PhoneInput
                  id="phone"
                  value={field.value}
                  onChange={(next) => {
                    field.onChange(next);
                    if (conflict && next !== conflict) setConflict(null);
                  }}
                  invalid={Boolean(fieldState.error)}
                  describedBy="phone-desc phone-error"
                />
              )}
            />
            {conflict && currentPhone === conflict && (
              <p
                id="phone-error"
                role="alert"
                className="text-sm font-medium text-destructive"
              >
                {messages.auth.duplicatePhone}{" "}
                <Link
                  href={signInHref()}
                  className="underline underline-offset-2"
                >
                  {messages.auth.loginInstead}
                </Link>
              </p>
            )}
          </Field>

          <Field
            label={messages.register.ageLabel}
            id="age"
            error={form.formState.errors.age?.message}
          >
            <Input
              id="age"
              type="number"
              inputMode="numeric"
              min={18}
              max={65}
              className="h-11"
              aria-invalid={Boolean(form.formState.errors.age) || undefined}
              {...form.register("age")}
            />
          </Field>

          <Field
            label={messages.register.bloodTypeLabel}
            id="blood_type"
            error={form.formState.errors.blood_type?.message}
          >
            <Controller
              control={form.control}
              name="blood_type"
              render={({ field, fieldState }) => (
                <Select
                  value={field.value === "unknown" ? "" : field.value}
                  onValueChange={(v) =>
                    field.onChange((v as string) || "unknown")
                  }
                  disabled={unknownBloodType}
                >
                  <SelectTrigger
                    id="blood_type"
                    className={cn(
                      "h-11 w-full",
                      fieldState.error && "border-destructive",
                    )}
                    aria-invalid={Boolean(fieldState.error) || undefined}
                  >
                    <SelectValue placeholder="Select your blood type" />
                  </SelectTrigger>
                  <SelectContent>
                    {BLOOD_TYPES.map((t) => (
                      <SelectItem key={t} value={t}>
                        {t}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            <Controller
              control={form.control}
              name="unknownBloodType"
              render={({ field }) => (
                <label className="mt-2 flex items-center gap-2 text-sm text-foreground">
                  <Checkbox
                    id="unknownBloodType"
                    checked={field.value}
                    onCheckedChange={(next) => {
                      field.onChange(next);
                      if (next) {
                        form.setValue("blood_type", "unknown", {
                          shouldValidate: true,
                        });
                      }
                    }}
                  />
                  <span>{messages.register.bloodTypeUnknown}</span>
                </label>
              )}
            />
          </Field>

          <Field
            label={messages.register.cityLabel}
            id="city"
            error={form.formState.errors.city?.message}
          >
            <Controller
              control={form.control}
              name="city"
              render={({ field, fieldState }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger
                    id="city"
                    className={cn(
                      "h-11 w-full",
                      fieldState.error && "border-destructive",
                    )}
                    aria-invalid={Boolean(fieldState.error) || undefined}
                  >
                    <SelectValue placeholder="Select your city" />
                  </SelectTrigger>
                  <SelectContent>
                    {CITIES.map((c) => (
                      <SelectItem key={c.name} value={c.name}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </Field>

          <Field
            label={messages.register.genderLabel}
            id="gender"
            error={form.formState.errors.gender?.message}
          >
            <Controller
              control={form.control}
              name="gender"
              render={({ field }) => (
                <RadioGroup
                  value={field.value}
                  onValueChange={field.onChange}
                  className="grid grid-cols-2 gap-2"
                >
                  <RadioLabel
                    value="female"
                    current={field.value}
                    label="Female"
                  />
                  <RadioLabel value="male" current={field.value} label="Male" />
                </RadioGroup>
              )}
            />
          </Field>

          <div className="flex flex-col gap-2">
            <Controller
              control={form.control}
              name="consent"
              render={({ field, fieldState }) => (
                <label className="flex items-start gap-3 text-sm text-foreground">
                  <Checkbox
                    id="consent"
                    checked={Boolean(field.value)}
                    onCheckedChange={(next) =>
                      field.onChange(next ? true : false)
                    }
                    aria-invalid={Boolean(fieldState.error) || undefined}
                    aria-describedby={
                      fieldState.error ? "consent-error" : undefined
                    }
                    className="mt-0.5"
                  />
                  <span>{messages.register.consent}</span>
                </label>
              )}
            />
            {form.formState.errors.consent && (
              <p
                id="consent-error"
                role="alert"
                className="text-sm font-medium text-destructive"
              >
                {form.formState.errors.consent.message}
              </p>
            )}
          </div>

          <Button
            type="submit"
            className="h-11"
            disabled={form.formState.isSubmitting}
          >
            {form.formState.isSubmitting ? (
              <>
                <Loader2 aria-hidden className="mr-2 size-4 animate-spin" />
                Continuing…
              </>
            ) : (
              messages.register.submit
            )}
          </Button>

          <p className="text-center text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link
              href={signInHref()}
              className="font-medium text-primary hover:text-primary-hover"
            >
              Sign in
            </Link>
          </p>
        </form>
      )}

      {step === "gps" && (
        <GpsPrompt
          onAllow={(coords) => handleGpsDecision(coords)}
          onSkip={() => handleGpsDecision(null)}
        />
      )}
    </section>
  );
}

interface FieldProps {
  id: string;
  label: string;
  description?: string;
  error?: string;
  children: React.ReactNode;
}

function Field({ id, label, description, error, children }: FieldProps) {
  const descId = description ? `${id}-desc` : undefined;
  const errId = error ? `${id}-error` : undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {description && (
        <p id={descId} className="text-xs text-muted-foreground">
          {description}
        </p>
      )}
      {error && (
        <p
          id={errId}
          role="alert"
          className="text-sm font-medium text-destructive"
        >
          {error}
        </p>
      )}
    </div>
  );
}

interface RadioLabelProps {
  value: string;
  current: string;
  label: string;
}

function RadioLabel({ value, current, label }: RadioLabelProps) {
  const active = value === current;
  return (
    <label
      className={cn(
        "flex h-11 cursor-pointer items-center gap-2 rounded-lg border bg-card px-3 text-sm text-foreground transition-colors",
        active
          ? "border-primary bg-primary-subtle"
          : "border-border",
      )}
    >
      <RadioGroupItem value={value} />
      <span>{label}</span>
    </label>
  );
}
