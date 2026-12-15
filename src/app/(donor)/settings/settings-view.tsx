"use client";

import { useId } from "react";
import Link from "next/link";
import {
  ChevronRight,
  ClipboardCheck,
  History,
  LogOut,
  UserPen,
} from "lucide-react";
import { toast } from "sonner";

import { DonorPage } from "@/components/donor/donor-page";
import { SectionCard } from "@/components/shared/query-states";
import { ThemeSegmented } from "@/components/theme/theme-toggle";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/lib/auth/auth-context";
import { messages } from "@/lib/i18n/messages";
import { useAvailabilityMutation, useUpdateDonor } from "@/lib/queries/donor";
import { cn } from "@/lib/utils";

const t = messages.pages.settings;

type Pref = "email" | "sms" | "whatsapp" | "both";
const PREFS: Pref[] = ["email", "sms", "whatsapp", "both"];

function isPref(value: unknown): value is Pref {
  return PREFS.includes(value as Pref);
}

export function SettingsView() {
  const { donor, logout } = useAuth();
  const update = useUpdateDonor();
  const availability = useAvailabilityMutation();
  const availabilityLabel = useId();
  const availabilityHint = useId();

  const pref: Pref = isPref(donor?.notification_pref)
    ? donor.notification_pref
    : "email";

  function changePref(value: unknown) {
    if (!isPref(value) || value === pref) return;
    update.mutate(
      { notification_pref: value },
      {
        onSuccess: () => toast.success(t.saved),
        onError: () => toast.error(t.saveError),
      },
    );
  }

  function changeAvailability(next: boolean) {
    availability.mutate(next, {
      onSuccess: () => toast.success(t.saved),
      onError: () => toast.error(t.saveError),
    });
  }

  return (
    <DonorPage title={t.title} description={t.subtitle}>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <SectionCard title={t.appearanceTitle} description={t.appearanceHint}>
          <ThemeSegmented labeled className="sm:max-w-md" />
        </SectionCard>

        <SectionCard title={t.alertsTitle} description={t.alertsHint}>
          <RadioGroup
            value={pref}
            onValueChange={changePref}
            disabled={update.isPending}
            className="grid grid-cols-1 gap-2 sm:grid-cols-2"
          >
            {PREFS.map((value) => (
              <label
                key={value}
                className={cn(
                  "flex h-12 cursor-pointer items-center gap-3 rounded-xl border px-4 text-sm font-medium text-foreground transition-colors",
                  value === pref
                    ? "border-primary bg-primary-subtle"
                    : "border-border bg-card hover:bg-muted",
                )}
              >
                <RadioGroupItem value={value} />
                <span>{t.prefs[value]}</span>
              </label>
            ))}
          </RadioGroup>
        </SectionCard>

        <SectionCard title={t.availabilityTitle}>
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-col gap-1">
              <p
                id={availabilityLabel}
                className="text-sm font-medium text-foreground"
              >
                {t.availabilityLabel}
              </p>
              <p
                id={availabilityHint}
                className="text-sm text-muted-foreground"
              >
                {t.availabilityHint}
              </p>
            </div>
            <Switch
              aria-labelledby={availabilityLabel}
              aria-describedby={availabilityHint}
              checked={donor?.is_available ?? false}
              disabled={availability.isPending}
              onCheckedChange={changeAvailability}
              className="mt-0.5"
            />
          </div>
        </SectionCard>

        <SectionCard title={t.accountTitle}>
          <nav className="flex flex-col divide-y divide-border">
            <SettingsLink
              href="/profile"
              icon={<UserPen aria-hidden className="size-5" />}
              label={t.editProfile}
            />
            <SettingsLink
              href="/history"
              icon={<History aria-hidden className="size-5" />}
              label={t.viewHistory}
            />
            <SettingsLink
              href="/eligibility"
              icon={<ClipboardCheck aria-hidden className="size-5" />}
              label={t.checkEligibility}
            />
            <button
              type="button"
              onClick={() => void logout()}
              className="flex h-14 items-center gap-3 text-sm font-medium text-primary outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <LogOut aria-hidden className="size-5" />
              {t.signOut}
            </button>
          </nav>
        </SectionCard>
      </div>
    </DonorPage>
  );
}

function SettingsLink({
  href,
  icon,
  label,
}: {
  href: string;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <Link
      href={href}
      className="flex h-14 items-center gap-3 text-sm font-medium text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <span className="text-muted-foreground">{icon}</span>
      <span className="flex-1">{label}</span>
      <ChevronRight aria-hidden className="size-4 text-muted-foreground" />
    </Link>
  );
}
