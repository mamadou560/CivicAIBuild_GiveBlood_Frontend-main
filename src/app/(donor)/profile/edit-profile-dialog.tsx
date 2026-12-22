"use client";

import * as React from "react";
import { useForm, Controller, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Loader2, MapPin, Pencil } from "lucide-react";

import { ApiError, mapApiErrorToForm } from "@/lib/api/errors";
import { useAuth } from "@/lib/auth/auth-context";
import { useSetDonorBloodType, useUpdateDonor } from "@/lib/queries/donor";
import { checkPhoneAvailable } from "@/lib/supabase/donor-queries";
import { phone as phoneSchema, cityName } from "@/lib/validation";
import { CITIES } from "@/lib/constants/cities";
import { BLOOD_TYPES, type BloodType } from "@/lib/constants/blood-types";
import { messages } from "@/lib/i18n/messages";
import type { Donor, UpdateDonorRequest } from "@/lib/api/donor";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PhoneInput } from "@/components/auth/phone-input";
import { cn } from "@/lib/utils";

const formSchema = z.object({
  // "" = not set yet (donor registered with "I don't know my blood type").
  blood_type: z.union([z.enum(BLOOD_TYPES), z.literal("")]),
  phone: phoneSchema,
  city: cityName,
});

function knownBloodType(value: Donor["blood_type"]): BloodType | "" {
  return (BLOOD_TYPES as readonly string[]).includes(value ?? "")
    ? (value as BloodType)
    : "";
}

type FormValues = z.infer<typeof formSchema>;

export interface EditProfileDialogProps {
  donor: Donor;
  /** Open on first render, e.g. from the dashboard's "Add your blood group". */
  defaultOpen?: boolean;
}

export function EditProfileDialog({ donor, defaultOpen = false }: EditProfileDialogProps) {
  const [open, setOpen] = React.useState(defaultOpen);
  // Centre-verified groups are locked; self-reported ones can be set here.
  const canSetBloodType = !donor.is_verified;

  return (
    <>
      <Button
        type="button"
        className="h-11 w-full"
        onClick={() => setOpen(true)}
      >
        <Pencil aria-hidden className="mr-2 size-4" />
        {messages.profile.editCta}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{messages.profile.editTitle}</DialogTitle>
            <DialogDescription>
              {canSetBloodType
                ? messages.profile.editDescriptionWithBlood
                : messages.profile.editDescription}
            </DialogDescription>
          </DialogHeader>
          {open && (
            <EditProfileBody
              donor={donor}
              canSetBloodType={canSetBloodType}
              onDone={() => setOpen(false)}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

interface EditProfileBodyProps {
  donor: Donor;
  canSetBloodType: boolean;
  onDone: () => void;
}

function EditProfileBody({ donor, canSetBloodType, onDone }: EditProfileBodyProps) {
  const { refresh } = useAuth();
  const updateDonor = useUpdateDonor();
  const setBloodType = useSetDonorBloodType();

  const currentBloodType = knownBloodType(donor.blood_type);
  const currentPhone = donor.phone ?? "";
  const currentCity = donor.city ?? "";

  const [coords, setCoords] = React.useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [coordsUpdated, setCoordsUpdated] = React.useState(false);
  const [gpsRequesting, setGpsRequesting] = React.useState(false);
  const [gpsDenied, setGpsDenied] = React.useState(false);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      blood_type: currentBloodType,
      phone: currentPhone,
      city: currentCity,
    },
    mode: "onSubmit",
  });

  const phoneValue = useWatch({ control: form.control, name: "phone" });
  const phoneChanging = phoneValue !== currentPhone;

  const handleUseLocation = async () => {
    if (typeof window === "undefined" || !("geolocation" in navigator)) {
      setGpsDenied(true);
      return;
    }
    setGpsRequesting(true);
    setGpsDenied(false);
    try {
      const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: false,
          timeout: 10_000,
          maximumAge: 60_000,
        });
      });
      setCoords({
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
      });
      setCoordsUpdated(true);
    } catch {
      setGpsDenied(true);
    } finally {
      setGpsRequesting(false);
    }
  };

  const buildPayload = (values: FormValues) => {
    const payload: UpdateDonorRequest = {};
    if (values.phone !== currentPhone) payload.phone = values.phone;
    if (values.city !== currentCity) payload.city = values.city;
    if (coords) {
      payload.latitude = coords.latitude;
      payload.longitude = coords.longitude;
    }
    return payload;
  };

  const commitUpdate = async (payload: UpdateDonorRequest) => {
    if (Object.keys(payload).length === 0) return null;
    const updated = await updateDonor.mutateAsync(payload);
    await refresh();
    return updated;
  };

  const handleFormSubmit = form.handleSubmit(async (values) => {
    const phoneChanged = values.phone !== currentPhone;
    const payload = buildPayload(values);
    const bloodTypeChanged =
      canSetBloodType &&
      values.blood_type !== "" &&
      values.blood_type !== currentBloodType;

    if (Object.keys(payload).length === 0 && !bloodTypeChanged) {
      onDone();
      return;
    }

    try {
      if (phoneChanged) {
        await checkPhoneAvailable(values.phone);
      }
      if (bloodTypeChanged && values.blood_type !== "") {
        await setBloodType.mutateAsync(values.blood_type);
      }
      if (Object.keys(payload).length > 0) {
        await commitUpdate(payload);
      } else {
        await refresh();
      }
      toast.success(messages.profile.saveSuccess);
      onDone();
    } catch (error) {
      handleUpdateError(error);
    }
  });

  const handleUpdateError = (error: unknown) => {
    if (error instanceof ApiError) {
      if (mapApiErrorToForm(error, form.setError)) return;
      if (error.code === "RATE_LIMITED") {
        toast.error(messages.auth.rateLimited);
        return;
      }
    }
    toast.error(messages.errors.genericBody);
  };

  return (
    <form
      onSubmit={handleFormSubmit}
      className="flex flex-col gap-4"
      noValidate
    >
      {canSetBloodType && (
        <Field
          id="profile-blood-type"
          label={messages.profile.bloodTypeSection}
          error={form.formState.errors.blood_type?.message}
        >
          <Controller
            control={form.control}
            name="blood_type"
            render={({ field, fieldState }) => (
              <Select
                value={field.value}
                onValueChange={(v) => field.onChange((v as BloodType) || "")}
              >
                <SelectTrigger
                  id="profile-blood-type"
                  className={cn(
                    "h-11 w-full",
                    fieldState.error && "border-destructive",
                  )}
                  aria-invalid={Boolean(fieldState.error) || undefined}
                  aria-describedby="profile-blood-type-helper"
                >
                  <SelectValue placeholder={messages.profile.bloodTypePlaceholder} />
                </SelectTrigger>
                <SelectContent>
                  {BLOOD_TYPES.map((type) => (
                    <SelectItem key={type} value={type}>
                      {type}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
          <p id="profile-blood-type-helper" className="text-xs text-muted-foreground">
            {messages.profile.bloodTypeHelper}
          </p>
        </Field>
      )}

      <Field
        id="profile-phone"
        label={messages.profile.phoneSection}
        error={form.formState.errors.phone?.message}
      >
        <Controller
          control={form.control}
          name="phone"
          render={({ field, fieldState }) => (
            <PhoneInput
              id="profile-phone"
              value={field.value}
              onChange={field.onChange}
              invalid={Boolean(fieldState.error)}
              describedBy="profile-phone-helper"
            />
          )}
        />
        {phoneChanging && (
          <p
            id="profile-phone-helper"
            className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900"
          >
            {messages.profile.phoneChangeNotice}
          </p>
        )}
      </Field>

      <Field
        id="profile-city"
        label={messages.profile.citySection}
        error={form.formState.errors.city?.message}
      >
        <Controller
          control={form.control}
          name="city"
          render={({ field, fieldState }) => (
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger
                id="profile-city"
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

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="profile-location">
          {messages.profile.locationSection}
        </Label>
        <Button
          type="button"
          variant="outline"
          onClick={handleUseLocation}
          disabled={gpsRequesting}
          className="h-11 w-full justify-start border-border bg-card text-primary hover:bg-primary-subtle"
        >
          {gpsRequesting ? (
            <>
              <Loader2 aria-hidden className="mr-2 size-4 animate-spin" />
              Requesting…
            </>
          ) : (
            <>
              <MapPin aria-hidden className="mr-2 size-4" />
              {coordsUpdated
                ? messages.profile.useCurrentLocationAgain
                : messages.profile.useCurrentLocation}
            </>
          )}
        </Button>
        {coordsUpdated && !gpsDenied && (
          <p role="status" className="text-xs text-muted-foreground">
            {messages.profile.locationShared}
          </p>
        )}
        {gpsDenied && (
          <p role="status" className="text-xs text-amber-800">
            {messages.profile.locationDenied}
          </p>
        )}
      </div>

      <div className="-mx-4 -mb-4 mt-2 flex flex-col-reverse gap-2 rounded-b-xl border-t bg-muted/50 p-4 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="outline"
          onClick={onDone}
          className="h-11 border-border bg-card text-primary hover:bg-primary-subtle"
        >
          {messages.profile.cancel}
        </Button>
        <Button
          type="submit"
          disabled={
            form.formState.isSubmitting || updateDonor.isPending || setBloodType.isPending
          }
          className="h-11"
        >
          {form.formState.isSubmitting || updateDonor.isPending || setBloodType.isPending ? (
            <>
              <Loader2 aria-hidden className="mr-2 size-4 animate-spin" />
              Saving…
            </>
          ) : (
            messages.profile.saveChanges
          )}
        </Button>
      </div>
    </form>
  );
}

interface FieldProps {
  id: string;
  label: string;
  error?: string;
  children: React.ReactNode;
}

function Field({ id, label, error, children }: FieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
