"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, Controller, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { z } from "zod";
import { toast } from "sonner";
import { Clock, Info, Loader2, Minus, Plus, RadioTower, Siren } from "lucide-react";

import { PhoneInput } from "@/components/auth/phone-input";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError } from "@/lib/api/errors";
import { useStaffAuth } from "@/lib/auth/staff-auth-context";
import { BLOOD_TYPES, type BloodTypeWithAny } from "@/lib/constants/blood-types";
import { messages } from "@/lib/i18n/messages";
import {
  createStaffBloodRequest,
  type Urgency,
} from "@/lib/supabase/staff-requests";
import { phone } from "@/lib/validation";
import { cn } from "@/lib/utils";

const formSchema = z.object({
  blood_type: z.enum([...BLOOD_TYPES, "any"]),
  units_needed: z
    .number({ message: "Enter units needed." })
    .int("Units must be a whole number.")
    .min(1, "At least 1 unit.")
    .max(10, "Maximum 10 units."),
  urgency: z.enum(["critical", "urgent", "routine"]),
  contact_name: z.string().trim().min(1, "Enter a contact name."),
  contact_phone: phone,
  patient_notes: z
    .string()
    .max(500, "Notes must be 500 characters or fewer.")
    .optional(),
});

type FormValues = z.infer<typeof formSchema>;

const BLOOD_OPTIONS: BloodTypeWithAny[] = [...BLOOD_TYPES, "any"];

const URGENCY_OPTIONS: {
  value: Urgency;
  title: string;
  description: string;
  Icon: React.ElementType;
  selected: string;
  iconWrap: string;
}[] = [
  {
    value: "critical",
    title: messages.hospital.requests.urgencyOptions.critical.title,
    description: messages.hospital.requests.urgencyOptions.critical.description,
    Icon: Siren,
    selected: "border-emergency bg-white ring-1 ring-emergency",
    iconWrap: "bg-emergency text-white",
  },
  {
    value: "urgent",
    title: messages.hospital.requests.urgencyOptions.urgent.title,
    description: messages.hospital.requests.urgencyOptions.urgent.description,
    Icon: Clock,
    selected: "border-warning bg-white ring-1 ring-warning",
    iconWrap: "bg-warning text-white",
  },
  {
    value: "routine",
    title: messages.hospital.requests.urgencyOptions.routine.title,
    description: messages.hospital.requests.urgencyOptions.routine.description,
    Icon: Info,
    selected: "border-slate-400 bg-white ring-1 ring-slate-400",
    iconWrap: "bg-slate-600 text-white",
  },
];

export function NewBloodRequestForm() {
  const router = useRouter();
  const { staff } = useStaffAuth();

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      blood_type: "O+",
      units_needed: 2,
      urgency: "critical",
      contact_name: staff?.name ?? "",
      contact_phone: staff?.phone?.startsWith("+220") ? staff.phone : "",
      patient_notes: "",
    },
    mode: "onSubmit",
  });

  React.useEffect(() => {
    if (!staff) return;
    if (!form.getValues("contact_name")) {
      form.setValue("contact_name", staff.name);
    }
    if (!form.getValues("contact_phone") && staff.phone.startsWith("+220")) {
      form.setValue("contact_phone", staff.phone);
    }
  }, [staff, form]);

  const mutation = useMutation({
    mutationFn: async (values: FormValues) => {
      if (!staff) {
        throw new ApiError(401, {
          code: "UNAUTHENTICATED",
          message: "Sign in required.",
        });
      }
      return createStaffBloodRequest(staff.id, staff.hospital_id, {
        blood_type: values.blood_type,
        units_needed: values.units_needed,
        urgency: values.urgency,
        contact_name: values.contact_name,
        contact_phone: values.contact_phone,
        patient_notes: values.patient_notes || null,
      });
    },
    onSuccess: (created) => {
      toast.success(messages.hospital.requests.successToast);
      router.push(`/hospital/requests/${created.id}`);
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === "RATE_LIMITED") {
        form.setError("root", {
          message: messages.hospital.requests.rateLimited,
        });
        return;
      }
      if (error instanceof ApiError && error.code === "VALIDATION_FAILED") {
        const details = error.details ?? {};
        for (const [field, reasons] of Object.entries(details)) {
          if (!reasons?.[0]) continue;
          form.setError(field as keyof FormValues, {
            type: "server",
            message: reasons[0],
          });
        }
        return;
      }
      toast.error(messages.errors.genericTitle, {
        description:
          error instanceof Error ? error.message : messages.errors.genericBody,
      });
    },
  });

  const onSubmit = form.handleSubmit((values) => {
    mutation.mutate(values);
  });

  const units = useWatch({ control: form.control, name: "units_needed" });
  const urgency = useWatch({ control: form.control, name: "urgency" });
  const bloodType = useWatch({ control: form.control, name: "blood_type" });

  return (
    <section className="mx-auto flex w-full min-w-0 max-w-3xl flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold text-foreground">
          {messages.hospital.requests.newTitle}
        </h1>
        <p className="text-sm text-muted-foreground">
          {messages.hospital.requests.newDescription}
        </p>
      </header>

      <div
        role="status"
        className="flex gap-3 rounded-xl border border-border bg-white px-4 py-3 text-foreground shadow-sm"
      >
        <RadioTower aria-hidden className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
        <div className="min-w-0">
          <p className="text-sm font-semibold">
            {messages.hospital.requests.waveBannerTitle}
          </p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {messages.hospital.requests.waveBannerBody}
          </p>
        </div>
      </div>

      <form
        className="flex flex-col gap-8 rounded-xl border border-border bg-white p-4 shadow-sm sm:p-6"
        onSubmit={onSubmit}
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

        <fieldset className="flex flex-col gap-3">
          <legend className="text-sm font-semibold text-foreground">
            {messages.hospital.requests.bloodTypeLabel}
          </legend>
          <div
            className="grid grid-cols-3 gap-2 sm:grid-cols-5"
            role="radiogroup"
            aria-label={messages.hospital.requests.bloodTypeLabel}
          >
            {BLOOD_OPTIONS.map((type) => {
              const selected = bloodType === type;
              const isAny = type === "any";
              return (
                <button
                  key={type}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() =>
                    form.setValue("blood_type", type, {
                      shouldValidate: true,
                      shouldDirty: true,
                    })
                  }
                  className={cn(
                    "inline-flex min-h-11 items-center justify-center rounded-lg border px-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                    isAny && "col-span-3 sm:col-span-1",
                    selected
                      ? "border-primary bg-primary-subtle text-primary"
                      : "border-border bg-white text-foreground hover:bg-primary-subtle",
                  )}
                >
                  {isAny ? messages.hospital.requests.bloodTypeAny : type}
                </button>
              );
            })}
          </div>
          {bloodType === "any" && (
            <p className="text-sm text-muted-foreground">
              {messages.hospital.requests.bloodTypeAnyHint}
            </p>
          )}
          {form.formState.errors.blood_type && (
            <p className="text-sm font-medium text-destructive" role="alert">
              {form.formState.errors.blood_type.message}
            </p>
          )}
        </fieldset>

        <fieldset className="flex flex-col gap-3">
          <legend className="text-sm font-semibold text-foreground">
            {messages.hospital.requests.unitsLabel}
          </legend>
          <p className="text-sm text-muted-foreground">
            {messages.hospital.requests.unitsHint}
          </p>
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="outline"
              className="size-11 shrink-0 border-border bg-white p-0 text-primary hover:bg-primary-subtle hover:text-primary-hover"
              aria-label="Decrease units"
              disabled={units <= 1}
              onClick={() =>
                form.setValue(
                  "units_needed",
                  Math.max(1, Number(units) - 1),
                  { shouldValidate: true, shouldDirty: true },
                )
              }
            >
              <Minus aria-hidden className="size-4" />
            </Button>
            <Input
              id="units-needed"
              type="number"
              inputMode="numeric"
              min={1}
              max={10}
              className="h-11 w-20 bg-white text-center text-base font-semibold text-foreground aria-invalid:bg-white"
              aria-invalid={Boolean(form.formState.errors.units_needed)}
              aria-describedby={
                form.formState.errors.units_needed
                  ? "units-needed-error"
                  : undefined
              }
              {...form.register("units_needed", { valueAsNumber: true })}
            />
            <Button
              type="button"
              variant="outline"
              className="size-11 shrink-0 border-border bg-white p-0 text-primary hover:bg-primary-subtle hover:text-primary-hover"
              aria-label="Increase units"
              disabled={units >= 10}
              onClick={() =>
                form.setValue(
                  "units_needed",
                  Math.min(10, Number(units) + 1),
                  { shouldValidate: true, shouldDirty: true },
                )
              }
            >
              <Plus aria-hidden className="size-4" />
            </Button>
          </div>
          {form.formState.errors.units_needed && (
            <p id="units-needed-error" className="text-sm font-medium text-destructive" role="alert">
              {form.formState.errors.units_needed.message}
            </p>
          )}
        </fieldset>

        <fieldset className="flex flex-col gap-3">
          <legend className="text-sm font-semibold text-foreground">
            {messages.hospital.requests.urgencyLabel}
          </legend>
          <div
            className="grid gap-3 sm:grid-cols-3"
            role="radiogroup"
            aria-label={messages.hospital.requests.urgencyLabel}
          >
            {URGENCY_OPTIONS.map((option) => {
              const selected = urgency === option.value;
              const Icon = option.Icon;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() =>
                    form.setValue("urgency", option.value, {
                      shouldValidate: true,
                      shouldDirty: true,
                    })
                  }
                  className={cn(
                    "flex min-h-22 flex-col items-start gap-2 rounded-xl border bg-white p-4 text-left shadow-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                    selected
                      ? option.selected
                      : "border-border hover:bg-slate-50",
                  )}
                >
                  <span
                    className={cn(
                      "inline-flex size-8 items-center justify-center rounded-full",
                      selected
                        ? option.iconWrap
                        : "bg-slate-100 text-slate-600",
                    )}
                  >
                    <Icon aria-hidden className="size-4" />
                  </span>
                  <span className="text-sm font-semibold text-foreground">
                    {option.title}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {option.description}
                  </span>
                </button>
              );
            })}
          </div>
          {form.formState.errors.urgency && (
            <p className="text-sm font-medium text-destructive" role="alert">
              {form.formState.errors.urgency.message}
            </p>
          )}
        </fieldset>

        <div className="grid gap-6 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="contact-name">
              {messages.hospital.requests.contactNameLabel}
            </Label>
            <p className="text-xs text-muted-foreground">
              {messages.hospital.requests.contactNameHint}
            </p>
            <Input
              id="contact-name"
              className="h-11 bg-white text-foreground aria-invalid:bg-white"
              autoComplete="name"
              aria-invalid={Boolean(form.formState.errors.contact_name)}
              aria-describedby={
                form.formState.errors.contact_name
                  ? "contact-name-error"
                  : undefined
              }
              {...form.register("contact_name")}
            />
            {form.formState.errors.contact_name && (
              <p id="contact-name-error" className="text-sm font-medium text-destructive" role="alert">
                {form.formState.errors.contact_name.message}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="contact-phone">
              {messages.hospital.requests.contactPhoneLabel}
            </Label>
            <Controller
              control={form.control}
              name="contact_phone"
              render={({ field }) => (
                <PhoneInput
                  id="contact-phone"
                  className="bg-white"
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  invalid={Boolean(form.formState.errors.contact_phone)}
                  describedBy={
                    form.formState.errors.contact_phone
                      ? "contact-phone-error"
                      : undefined
                  }
                />
              )}
            />
            {form.formState.errors.contact_phone && (
              <p id="contact-phone-error" className="text-sm font-medium text-destructive" role="alert">
                {form.formState.errors.contact_phone.message}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="patient-notes">
            {messages.hospital.requests.notesLabel}
          </Label>
          <p className="text-xs text-muted-foreground">
            {messages.hospital.requests.notesHint}
          </p>
          <textarea
            id="patient-notes"
            rows={3}
            maxLength={500}
            placeholder={messages.hospital.requests.notesPlaceholder}
            aria-invalid={Boolean(form.formState.errors.patient_notes)}
            aria-describedby={
              form.formState.errors.patient_notes
                ? "patient-notes-error"
                : undefined
            }
            className={cn(
              "min-h-24 w-full rounded-lg border border-input bg-white px-3 py-2 text-base text-foreground outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm",
              form.formState.errors.patient_notes &&
                "border-destructive bg-white ring-1 ring-destructive/25",
            )}
            {...form.register("patient_notes")}
          />
          {form.formState.errors.patient_notes && (
            <p id="patient-notes-error" className="text-sm font-medium text-destructive" role="alert">
              {form.formState.errors.patient_notes.message}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
          <Link
            href="/hospital/requests"
            className={cn(
              buttonVariants({ variant: "outline" }),
              "inline-flex h-11 w-full items-center justify-center border-border bg-white text-primary hover:bg-primary-subtle hover:text-primary-hover sm:w-auto",
            )}
          >
            {messages.hospital.requests.cancel}
          </Link>
          <Button
            type="submit"
            className="h-11 w-full sm:w-auto"
            disabled={mutation.isPending || form.formState.isSubmitting}
          >
            {mutation.isPending ? (
              <>
                <Loader2 aria-hidden className="mr-2 size-4 animate-spin" />
                {messages.hospital.requests.submitting}
              </>
            ) : (
              messages.hospital.requests.submit
            )}
          </Button>
        </div>
      </form>
    </section>
  );
}
