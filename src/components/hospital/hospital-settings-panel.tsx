"use client";

import * as React from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { z } from "zod";
import { Loader2, LogOut, RefreshCw } from "lucide-react";

import { ChangePasswordCard } from "@/components/auth/change-password-card";
import { PhoneInput } from "@/components/auth/phone-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useStaffAuth } from "@/lib/auth/staff-auth-context";
import { mapApiErrorToForm } from "@/lib/api/errors";
import { messages } from "@/lib/i18n/messages";
import { phone } from "@/lib/validation";
import { cn } from "@/lib/utils";
import {
  fetchStaffHospitalSettings,
  updateStaffAccountSettings,
  updateStaffHospitalSettings,
} from "@/lib/supabase/staff-settings";
import { createStaffClient } from "@/lib/supabase/staff-client";

const cardClass = "rounded-xl border border-border bg-card p-4 shadow-sm sm:p-6";

const secondaryActionClass =
  "h-11 border-border bg-card text-primary hover:bg-primary-subtle hover:text-primary-hover";

const inputClass = "h-11 bg-card text-foreground aria-invalid:bg-card";

const hospitalSchema = z.object({
  phone,
  operating_hours: z
    .string()
    .trim()
    .min(1, "Enter operating hours.")
    .max(100, "Keep under 100 characters."),
});

const accountSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Enter your name.")
    .max(255, "Name is too long."),
  phone,
});

type HospitalValues = z.infer<typeof hospitalSchema>;
type AccountValues = z.infer<typeof accountSchema>;

export function HospitalSettingsPanel() {
  const { staff, refresh, logout } = useStaffAuth();
  const queryClient = useQueryClient();
  const hospitalId = staff?.hospital_id;

  const hospitalQuery = useQuery({
    queryKey: ["hospital", "settings", hospitalId],
    queryFn: () => fetchStaffHospitalSettings(hospitalId!),
    enabled: hospitalId != null,
  });

  const hospitalForm = useForm<HospitalValues>({
    resolver: zodResolver(hospitalSchema),
    defaultValues: {
      phone: "",
      operating_hours: "",
    },
  });

  const accountForm = useForm<AccountValues>({
    resolver: zodResolver(accountSchema),
    defaultValues: {
      name: staff?.name ?? "",
      phone: staff?.phone?.startsWith("+220") ? staff.phone : "",
    },
  });

  React.useEffect(() => {
    if (!hospitalQuery.data) return;
    hospitalForm.reset({
      phone: hospitalQuery.data.phone.startsWith("+220")
        ? hospitalQuery.data.phone
        : "",
      operating_hours: hospitalQuery.data.operating_hours,
    });
  }, [hospitalQuery.data, hospitalForm]);

  React.useEffect(() => {
    if (!staff) return;
    accountForm.reset({
      name: staff.name,
      phone: staff.phone.startsWith("+220") ? staff.phone : "",
    });
  }, [staff, accountForm]);

  const hospitalMutation = useMutation({
    mutationFn: (values: HospitalValues) =>
      updateStaffHospitalSettings(hospitalId!, values),
    onSuccess: async (data) => {
      toast.success(messages.hospital.settings.hospitalSuccess);
      await queryClient.invalidateQueries({
        queryKey: ["hospital", "settings", hospitalId],
      });
      hospitalForm.reset({
        phone: data.phone,
        operating_hours: data.operating_hours,
      });
      await refresh();
    },
    onError: (error) => {
      mapApiErrorToForm(error, hospitalForm.setError);
      toast.error(messages.hospital.settings.hospitalError, {
        description:
          error instanceof Error ? error.message : messages.errors.genericBody,
      });
    },
  });

  const accountMutation = useMutation({
    mutationFn: (values: AccountValues) =>
      updateStaffAccountSettings(staff!.id, values),
    onSuccess: async () => {
      toast.success(messages.hospital.settings.accountSuccess);
      await refresh();
    },
    onError: (error) => {
      mapApiErrorToForm(error, accountForm.setError);
      toast.error(messages.hospital.settings.accountError, {
        description:
          error instanceof Error ? error.message : messages.errors.genericBody,
      });
    },
  });

  if (!staff) return null;

  return (
    <section className="grid w-full min-w-0 items-start gap-6 xl:grid-cols-2">
      <header className="min-w-0 xl:col-span-2">
        <h1 className="page-title text-foreground">
          {messages.hospital.settings.title}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {messages.hospital.settings.description}
        </p>
      </header>

      {hospitalQuery.isLoading ? (
        <div className={cardClass}>
          <Skeleton className="h-6 w-40" />
          <Skeleton className="mt-4 h-11 w-full" />
          <Skeleton className="mt-3 h-11 w-full" />
        </div>
      ) : hospitalQuery.isError ? (
        <div className={cn(cardClass, "flex flex-col items-start gap-3")}>
          <p className="text-sm font-medium text-emergency">
            {messages.hospital.settings.loadError}
          </p>
          <Button
            type="button"
            variant="outline"
            className={cn(secondaryActionClass, "w-full sm:w-fit")}
            onClick={() => void hospitalQuery.refetch()}
          >
            <RefreshCw aria-hidden className="mr-2 size-4" />
            {messages.hospital.settings.retry}
          </Button>
        </div>
      ) : hospitalQuery.data ? (
        <form
          className={cn(cardClass, "flex flex-col gap-4")}
          onSubmit={hospitalForm.handleSubmit((values) =>
            hospitalMutation.mutate(values),
          )}
        >
          <h2 className="text-lg font-semibold text-foreground">
            {messages.hospital.settings.hospitalTitle}
          </h2>

          <ReadOnlyField
            label={messages.hospital.settings.hospitalName}
            value={hospitalQuery.data.name}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <ReadOnlyField
              label={messages.hospital.settings.hospitalCity}
              value={hospitalQuery.data.city}
            />
            <ReadOnlyField
              label={messages.hospital.settings.hospitalRegion}
              value={hospitalQuery.data.region}
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="hospital-phone">
              {messages.hospital.settings.hospitalPhone}
            </Label>
            <Controller
              control={hospitalForm.control}
              name="phone"
              render={({ field }) => (
                <PhoneInput
                  id="hospital-phone"
                  className="border-border bg-card"
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  invalid={Boolean(hospitalForm.formState.errors.phone)}
                  describedBy={
                    hospitalForm.formState.errors.phone
                      ? "hospital-phone-error"
                      : undefined
                  }
                />
              )}
            />
            {hospitalForm.formState.errors.phone ? (
              <p id="hospital-phone-error" className="text-sm font-medium text-emergency">
                {hospitalForm.formState.errors.phone.message}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="operating-hours">
              {messages.hospital.settings.operatingHours}
            </Label>
            <Input
              id="operating-hours"
              className={inputClass}
              aria-invalid={Boolean(hospitalForm.formState.errors.operating_hours)}
              {...hospitalForm.register("operating_hours")}
              aria-describedby="operating-hours-hint operating-hours-error"
            />
            <p id="operating-hours-hint" className="text-xs text-muted-foreground">
              {messages.hospital.settings.operatingHoursHint}
            </p>
            {hospitalForm.formState.errors.operating_hours ? (
              <p id="operating-hours-error" className="text-sm font-medium text-emergency">
                {hospitalForm.formState.errors.operating_hours.message}
              </p>
            ) : null}
          </div>

          <Button
            type="submit"
            className="h-11 w-full sm:w-fit"
            disabled={hospitalMutation.isPending || !hospitalForm.formState.isDirty}
          >
            {hospitalMutation.isPending ? (
              <Loader2 aria-hidden className="mr-2 size-4 animate-spin" />
            ) : null}
            {hospitalMutation.isPending
              ? messages.hospital.settings.hospitalSaving
              : messages.hospital.settings.hospitalSave}
          </Button>
        </form>
      ) : null}

      <form
        className={cn(cardClass, "flex flex-col gap-4")}
        onSubmit={accountForm.handleSubmit((values) =>
          accountMutation.mutate(values),
        )}
      >
        <h2 className="text-lg font-semibold text-foreground">
          {messages.hospital.settings.accountTitle}
        </h2>

        <div className="flex flex-col gap-2">
          <Label htmlFor="account-name">
            {messages.hospital.settings.accountName}
          </Label>
          <Input
            id="account-name"
            className={inputClass}
            aria-invalid={Boolean(accountForm.formState.errors.name)}
            {...accountForm.register("name")}
            aria-describedby={
              accountForm.formState.errors.name ? "account-name-error" : undefined
            }
          />
          {accountForm.formState.errors.name ? (
            <p id="account-name-error" className="text-sm font-medium text-emergency">
              {accountForm.formState.errors.name.message}
            </p>
          ) : null}
        </div>

        <ReadOnlyField
          label={messages.hospital.settings.accountEmail}
          value={staff.email}
        />
        <ReadOnlyField
          label={messages.hospital.settings.accountRole}
          value={
            staff.role === "admin"
              ? messages.hospital.settings.roleAdmin
              : messages.hospital.settings.roleStaff
          }
        />

        <div className="flex flex-col gap-2">
          <Label htmlFor="account-phone">
            {messages.hospital.settings.accountPhone}
          </Label>
          <Controller
            control={accountForm.control}
            name="phone"
            render={({ field }) => (
              <PhoneInput
                id="account-phone"
                className="border-border bg-card"
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                invalid={Boolean(accountForm.formState.errors.phone)}
                describedBy={
                  accountForm.formState.errors.phone
                    ? "account-phone-error"
                    : undefined
                }
              />
            )}
          />
          {accountForm.formState.errors.phone ? (
            <p id="account-phone-error" className="text-sm font-medium text-emergency">
              {accountForm.formState.errors.phone.message}
            </p>
          ) : null}
        </div>

        <Button
          type="submit"
          className="h-11 w-full sm:w-fit"
          disabled={accountMutation.isPending || !accountForm.formState.isDirty}
        >
          {accountMutation.isPending ? (
            <Loader2 aria-hidden className="mr-2 size-4 animate-spin" />
          ) : null}
          {accountMutation.isPending
            ? messages.hospital.settings.accountSaving
            : messages.hospital.settings.accountSave}
        </Button>
      </form>

      <ChangePasswordCard
        email={staff.email}
        getClient={createStaffClient}
        className="xl:col-span-2"
      />

      <div className={cn(cardClass, "flex flex-col gap-3 xl:col-span-2")}>
        <h2 className="text-lg font-semibold text-foreground">
          {messages.hospital.settings.sessionTitle}
        </h2>
        <p className="text-sm text-muted-foreground">
          {messages.hospital.settings.logoutHint}
        </p>
        <Button
          type="button"
          variant="outline"
          className={cn(secondaryActionClass, "w-full sm:w-fit")}
          onClick={() => void logout()}
        >
          <LogOut aria-hidden className="mr-2 size-4" />
          {messages.hospital.settings.logout}
        </Button>
      </div>
    </section>
  );
}

function ReadOnlyField({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <p className="text-sm font-medium text-foreground">{label}</p>
      <p className="rounded-lg border border-border bg-slate-50 px-3 py-2.5 text-sm break-words text-foreground">
        {value}
      </p>
    </div>
  );
}
