"use client";

import {
  Activity,
  BarChart3,
  CalendarDays,
  ClipboardList,
  Droplet,
  LayoutDashboard,
  Package,
  Settings,
  UserCog,
  Users,
} from "lucide-react";

import { PortalShell } from "@/components/nav/portal-shell";
import { useStaffAuth } from "@/lib/auth/staff-auth-context";
import { messages } from "@/lib/i18n/messages";

const NAV = [
  {
    href: "/hospital/dashboard",
    label: messages.hospital.nav.dashboard,
    Icon: LayoutDashboard,
  },
  {
    href: "/hospital/requests",
    label: messages.hospital.nav.requests,
    Icon: ClipboardList,
  },
  {
    href: "/hospital/donors",
    label: messages.hospital.nav.donors,
    Icon: Users,
  },
  {
    href: "/hospital/inventory",
    label: messages.hospital.nav.inventory,
    Icon: Package,
  },
  {
    href: "/hospital/schedule",
    label: messages.hospital.nav.schedule,
    Icon: CalendarDays,
  },
  {
    href: "/hospital/donations",
    label: messages.hospital.nav.donations,
    Icon: Droplet,
  },
  {
    href: "/hospital/reports",
    label: messages.hospital.nav.reports,
    Icon: BarChart3,
  },
  {
    href: "/hospital/activity",
    label: messages.hospital.nav.activity,
    Icon: Activity,
  },
  {
    href: "/hospital/staff",
    label: messages.hospital.nav.staff,
    Icon: UserCog,
  },
  {
    href: "/hospital/settings",
    label: messages.hospital.nav.settings,
    Icon: Settings,
  },
] as const;

export function HospitalShell({ children }: { children: React.ReactNode }) {
  const { staff, logout } = useStaffAuth();

  return (
    <PortalShell
      nav={NAV}
      navLabel={messages.hospital.nav.primary}
      caption={staff?.hospital.name ?? messages.hospital.shell.portalLabel}
      homeHref="/hospital/dashboard"
      userName={staff?.name ?? messages.hospital.shell.hospitalFallback}
      userDetail={messages.hospital.shell.portalLabel}
      logoutLabel={messages.hospital.shell.logout}
      onLogout={() => void logout()}
      contentClassName="max-w-7xl"
    >
      {children}
    </PortalShell>
  );
}
