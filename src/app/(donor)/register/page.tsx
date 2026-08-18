"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm, useWatch, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Droplets, Loader2 } from "lucide-react";

import { ApiError, mapApiErrorToForm } from "@/lib/api/errors";
import { useAuth } from "@/lib/auth/auth-context";
import { SKIP_OTP_ENABLED } from "@/lib/auth/skip-otp";
import { sendDonorOtp, verifyDonorOtp } from "@/lib/supabase/auth";
import { devPhoneRegister } from "@/lib/supabase/dev-auth";
import { toAuthUiError } from "@/lib/supabase/auth-errors";
import { createDonorProfile } from "@/lib/supabase/donor-auth";
import {
  age as ageSchema,
  bloodTypeWithUnknown,
  cityName,
  gender as genderSchema,
  notificationPref,
  phone as phoneSchema,
} from "@/lib/validation";
import { BLOOD_TYPES } from "@/lib/constants/blood-types";
import { CITIES } from "@/lib/constants/cities";
import { messages } from "@/lib/i18n/messages";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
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
import { OtpStep } from "@/components/auth/otp-step";
import { cn } from "@/lib/utils";

const registerSchema = z
  .object({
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
    notification_pref: notificationPref,
    consent: z.boolean().refine((v) => v === true, {
      message: "We need your consent to send you donation alerts.",
    }),
  })
  .refine((v) => v.unknownBloodType || v.blood_type !== "unknown", {
    path: ["blood_type"],
    message: "Select your blood type or check the box below.",
  });

type RegisterFormInput = z.input<typeof registerSchema>;
type RegisterFormOutput = z.output<typeof registerSchema>;

type Step = "form" | "gps" | "otp";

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
        className="flex items-center gap-2 text-red-600 transition-colors hover:text-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500"
        aria-label={`${messages.app.name} — ${messages.nav.home}`}
      >
        <Droplets aria-hidden className="size-6" />
        <span className="text-sm font-semibold">{messages.app.name}</span>
      </Link>
      <h1 className="text-2xl font-semibold text-slate-900">
        {messages.register.title}
      </h1>
    </section>
  );
}

function RegisterPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login, bootstrapSession } = useAuth();
  const prefillPhone = sanitizePrefillPhone(searchParams.get("phone"));
  const [step, setStep] = React.useState<Step>("form");
  const [pendingPhone, setPendingPhone] = React.useState<string>("");
  const [pendingForm, setPendingForm] = React.useState<RegisterFormOutput | null>(
    null,
  );
  const [gpsCoords, setGpsCoords] = React.useState<GpsCoords | null>(null);
  const [conflict, setConflict] = React.useState<string | null>(null);

  const form = useForm<RegisterFormInput, unknown, RegisterFormOutput>({
    resolver: zodResolver(registerSchema),
    mode: "onBlur",
    defaultValues: {
      name: "",
      phone: prefillPhone ?? "",
      age: "",
      unknownBloodType: false,
      blood_type: "unknown",
      city: "",
      gender: "female",
      notification_pref: "sms",
      consent: false,
    },
  });

  const unknownBloodType = useWatch({
    control: form.control,
    name: "unknownBloodType",
  });
  const currentPhone = useWatch({ control: form.control, name: "phone" });

  const handleFormSubmit = form.handleSubmit(async (values) => {
    setConflict(null);
    setPendingForm(values);
    setPendingPhone(values.phone);
    setStep("gps");
  });

  const handleGpsDecision = async (coords: GpsCoords | null) => {
    setGpsCoords(coords);
    if (!pendingForm) {
      toast.error(messages.errors.genericBody);
      setStep("form");
      return;
    }

    if (SKIP_OTP_ENABLED) {
      const bodyBloodType = pendingForm.unknownBloodType
        ? "unknown"
        : pendingForm.blood_type;

      try {
        await devPhoneRegister({
          name: pendingForm.name.trim(),
          phone: pendingForm.phone,
          blood_type: bodyBloodType,
          age: pendingForm.age,
          gender: pendingForm.gender,
          city: pendingForm.city,
          latitude: coords?.latitude ?? null,
          longitude: coords?.longitude ?? null,
          notification_pref: pendingForm.notification_pref,
        });

        // Cookie session from the route handler can lag one tick behind
        // the in-memory browser client — retry, then hard-navigate.
        let donor = await bootstrapSession();
        if (!donor) {
          await new Promise((resolve) => window.setTimeout(resolve, 150));
          donor = await bootstrapSession();
        }
        if (donor) login(donor);
        window.location.assign("/dashboard");
        return;
      } catch (error) {
        if (error instanceof Error && error.message === "CONFLICT") {
          form.setError("phone", {
            type: "server",
            message: messages.auth.duplicatePhone,
          });
          setConflict(pendingForm.phone);
          setStep("form");
          return;
        }
        toast.error(
          error instanceof Error ? error.message : messages.errors.genericBody,
        );
        setStep("form");
      }
      return;
    }

    try {
      await sendDonorOtp(pendingForm.phone);
      setStep("otp");
    } catch (error) {
      const uiError = toAuthUiError(error);
      if (uiError.code === "RATE_LIMITED") {
        toast.error(messages.auth.rateLimited);
        return;
      }
      toast.error(uiError.message ?? messages.errors.genericBody);
      setStep("form");
    }
  };

  const handleVerifyOtp = async (otp: string) => {
    if (!pendingForm) {
      throw new ApiError(500, {
        code: "SERVER_ERROR",
        message: "Registration data was lost. Please start again.",
      });
    }

    const session = await verifyDonorOtp(pendingForm.phone, otp);
    if (!session?.user) {
      throw new ApiError(500, {
        code: "SERVER_ERROR",
        message: "Verification succeeded but no session was created.",
      });
    }

    const bodyBloodType = pendingForm.unknownBloodType
      ? "unknown"
      : pendingForm.blood_type;

    try {
      const donor = await createDonorProfile({
        authUserId: session.user.id,
        name: pendingForm.name.trim(),
        phone: pendingForm.phone,
        bloodType: bodyBloodType,
        age: pendingForm.age,
        gender: pendingForm.gender,
        city: pendingForm.city,
        latitude: gpsCoords?.latitude ?? null,
        longitude: gpsCoords?.longitude ?? null,
        notificationPref: pendingForm.notification_pref,
      });

      login(donor);
      router.replace("/dashboard");
    } catch (error) {
      throw toAuthUiError(error);
    }
  };

  const handleResendOtp = async () => {
    if (!pendingPhone) return;
    await sendDonorOtp(pendingPhone);
    toast.success("New code sent.");
  };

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
          {step === "otp" ? "Confirm your phone" : messages.register.title}
        </h1>
        {step === "form" && (
          <p className="text-sm text-slate-600">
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
                  href={`/login?phone=${encodeURIComponent(conflict)}`}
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
                <label className="mt-2 flex items-center gap-2 text-sm text-slate-700">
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

          <Field
            label={messages.register.notificationPrefLabel}
            id="notification_pref"
            error={form.formState.errors.notification_pref?.message}
          >
            <Controller
              control={form.control}
              name="notification_pref"
              render={({ field }) => (
                <RadioGroup
                  value={field.value}
                  onValueChange={field.onChange}
                  className="grid grid-cols-3 gap-2"
                >
                  <RadioLabel value="sms" current={field.value} label="SMS" />
                  <RadioLabel
                    value="whatsapp"
                    current={field.value}
                    label="WhatsApp"
                  />
                  <RadioLabel value="both" current={field.value} label="Both" />
                </RadioGroup>
              )}
            />
          </Field>

          <div className="flex flex-col gap-2">
            <Controller
              control={form.control}
              name="consent"
              render={({ field, fieldState }) => (
                <label className="flex items-start gap-3 text-sm text-slate-700">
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
            className="h-11 bg-primary text-primary-foreground hover:bg-primary/90"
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

          <p className="text-center text-sm text-slate-500">
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-medium text-red-600 hover:text-red-700"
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

      {step === "otp" && !SKIP_OTP_ENABLED && (
        <OtpStep
          phone={pendingPhone}
          onSubmit={handleVerifyOtp}
          onResend={handleResendOtp}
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
        <p id={descId} className="text-xs text-slate-500">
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
        "flex h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm transition-colors",
        active
          ? "border-red-600 bg-red-50 text-slate-900"
          : "border-input text-slate-700 hover:border-slate-300",
      )}
    >
      <RadioGroupItem value={value} />
      <span>{label}</span>
    </label>
  );
}
