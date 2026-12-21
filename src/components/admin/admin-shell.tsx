"use client";

import {
  BarChart3,
  Building2,
  ClipboardList,
  KeyRound,
  LayoutDashboard,
  UserCog,
  Users,
} from "lucide-react";

import { PortalShell } from "@/components/nav/portal-shell";
import { useAdminAuth } from "@/lib/auth/admin-auth-context";
import { messages } from "@/lib/i18n/messages";

const NAV = [
  {
    href: "/admin/dashboard",
    label: messages.admin.nav.dashboard,
    Icon: LayoutDashboard,
  },
  {
    href: "/admin/donors",
    label: messages.admin.nav.donors,
    Icon: Users,
  },
  {
    href: "/admin/hospitals",
    label: messages.admin.nav.hospitals,
    Icon: Building2,
  },
  {
    href: "/admin/requests",
    label: messages.admin.nav.requests,
    Icon: ClipboardList,
  },
  {
    href: "/admin/analytics",
    label: messages.admin.nav.analytics,
    Icon: BarChart3,
  },
  {
    href: "/admin/users",
    label: messages.admin.nav.users,
    Icon: UserCog,
  },
  {
    href: "/admin/account",
    label: messages.admin.nav.account,
    Icon: KeyRound,
  },
] as const;

function roleLabel(role: string | undefined) {
  if (role === "moh_viewer") return messages.admin.roles.mohViewer;
  return messages.admin.roles.superAdmin;
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const { admin, logout } = useAdminAuth();

  return (
    <PortalShell
      nav={NAV}
      navLabel={messages.admin.nav.primary}
      caption={messages.admin.shell.title}
      homeHref="/admin/dashboard"
      userName={admin?.name ?? messages.admin.shell.title}
      userDetail={admin?.role ? roleLabel(admin.role) : undefined}
      logoutLabel={messages.admin.shell.logout}
      onLogout={() => void logout()}
    >
      {children}
    </PortalShell>
  );
}
