"use client";

import { useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ApiError, mapApiErrorToForm } from "@/lib/api/errors";
import { messages } from "@/lib/i18n/messages";
import { useCreateAdminHospitalStaff } from "@/lib/queries/admin";

const formSchema = z.object({
  name: z.string().trim().min(1, messages.admin.hospitals.staffNameRequired),
  email: z.string().email(messages.admin.hospitals.staffEmailInvalid),
  password: z.string().min(8, messages.admin.hospitals.staffPasswordMin),
  phoneLocal: z
    .string()
    .regex(/^\d{7}$/, messages.admin.hospitals.staffPhoneInvalid),
  role: z.enum(["admin", "staff"]),
});

type FormValues = z.infer<typeof formSchema>;

export interface StaffFormValues {
  name: string;
  email: string;
  password: string;
  phone: string;
  role: "admin" | "staff";
}

export function CreateStaffDialog({ hospitalId }: { hospitalId: number }) {
  const createMutation = useCreateAdminHospitalStaff(hospitalId);
  return <StaffFormDialog onCreate={(body) => createMutation.mutateAsync(body)} />;
}

/** Add-staff dialog shared by the admin dashboard and the hospital portal. */
export function StaffFormDialog({
  onCreate,
}: {
  onCreate: (body: StaffFormValues) => Promise<unknown>;
}) {
  const [open, setOpen] = useState(false);
  const [passwordReady, setPasswordReady] = useState(false);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      phoneLocal: "",
      role: "staff",
    },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await onCreate({
        name: values.name.trim(),
        email: values.email.trim(),
        password: values.password,
        phone: `+220${values.phoneLocal}`,
        role: values.role,
      });
      form.reset();
      setOpen(false);
    } catch (err) {
      if (mapApiErrorToForm(err, form.setError)) return;
      if (err instanceof ApiError && err.code === "CONFLICT") {
        form.setError("email", {
          message: messages.admin.hospitals.staffEmailConflict,
        });
        return;
      }
      form.setError("root", {
        message: messages.admin.hospitals.createStaffError,
      });
    }
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          form.reset();
          setPasswordReady(false);
        }
      }}
    >
      <Button
        type="button"
        className="h-11 bg-red-600 hover:bg-red-600/90"
        onClick={() => setOpen(true)}
      >
        <Plus aria-hidden className="mr-2 size-4" />
        {messages.admin.hospitals.createStaff}
      </Button>

      <DialogContent className="sm:max-w-md" showCloseButton>
        <DialogHeader>
          <DialogTitle>{messages.admin.hospitals.createStaffTitle}</DialogTitle>
          <DialogDescription>
            {messages.admin.hospitals.createStaffDescription}
          </DialogDescription>
        </DialogHeader>

        <form
          className="flex flex-col gap-3"
          onSubmit={onSubmit}
          noValidate
          autoComplete="off"
        >
          {form.formState.errors.root?.message ? (
            <p
              role="alert"
              className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 ring-1 ring-red-100"
            >
              {form.formState.errors.root.message}
            </p>
          ) : null}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="staff-name">
              {messages.admin.hospitals.staffNameLabel}
            </Label>
            <Input
              id="staff-name"
              className="h-11"
              autoComplete="name"
              aria-invalid={Boolean(form.formState.errors.name)}
              aria-describedby={
                form.formState.errors.name ? "staff-name-error" : undefined
              }
              {...form.register("name")}
            />
            {form.formState.errors.name ? (
              <p id="staff-name-error" className="text-sm text-red-700">
                {form.formState.errors.name.message}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="staff-email">
              {messages.admin.hospitals.staffEmailLabel}
            </Label>
            <Input
              id="staff-email"
              type="email"
              className="h-11"
              autoComplete="off"
              aria-invalid={Boolean(form.formState.errors.email)}
              aria-describedby={
                form.formState.errors.email ? "staff-email-error" : undefined
              }
              {...form.register("email")}
            />
            {form.formState.errors.email ? (
              <p id="staff-email-error" className="text-sm text-red-700">
                {form.formState.errors.email.message}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="staff-password">
              {messages.admin.hospitals.staffPasswordLabel}
            </Label>
            <Input
              id="staff-password"
              type="password"
              className="h-11"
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
                  ? "staff-password-error"
                  : undefined
              }
              {...form.register("password")}
            />
            {form.formState.errors.password ? (
              <p id="staff-password-error" className="text-sm text-red-700">
                {form.formState.errors.password.message}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="staff-phone">
              {messages.admin.hospitals.staffPhoneLabel}
            </Label>
            <div className="flex gap-2">
              <span className="inline-flex h-11 items-center rounded-lg border border-input bg-slate-50 px-3 text-sm text-slate-600">
                +220
              </span>
              <Input
                id="staff-phone"
                inputMode="numeric"
                maxLength={7}
                className="h-11"
                placeholder="7XXXXXX"
                aria-invalid={Boolean(form.formState.errors.phoneLocal)}
                aria-describedby={
                  form.formState.errors.phoneLocal
                    ? "staff-phone-error"
                    : undefined
                }
                {...form.register("phoneLocal")}
              />
            </div>
            {form.formState.errors.phoneLocal ? (
              <p id="staff-phone-error" className="text-sm text-red-700">
                {form.formState.errors.phoneLocal.message}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="staff-role">
              {messages.admin.hospitals.staffRoleLabel}
            </Label>
            <Controller
              control={form.control}
              name="role"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="staff-role" className="h-11 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="admin">
                      {messages.admin.hospitals.roleAdmin}
                    </SelectItem>
                    <SelectItem value="staff">
                      {messages.admin.hospitals.roleStaff}
                    </SelectItem>
                  </SelectContent>
                </Select>
              )}
            />
          </div>

          <DialogFooter className="mt-2 gap-2 sm:justify-end">
            <Button
              type="button"
              variant="outline"
              className="h-11"
              onClick={() => setOpen(false)}
            >
              {messages.admin.hospitals.cancel}
            </Button>
            <Button
              type="submit"
              className="h-11 bg-red-600 hover:bg-red-600/90"
              disabled={form.formState.isSubmitting}
            >
              {form.formState.isSubmitting ? (
                <>
                  <Loader2 aria-hidden className="mr-2 size-4 animate-spin" />
                  {messages.admin.hospitals.createStaffSubmitting}
                </>
              ) : (
                messages.admin.hospitals.createStaffSubmit
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
