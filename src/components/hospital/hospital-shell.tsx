"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarDays,
  ClipboardList,
  Droplets,
  LayoutDashboard,
  LogOut,
  Package,
  Settings,
  Users,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { useStaffAuth } from "@/lib/auth/staff-auth-context";
import { messages } from "@/lib/i18n/messages";
import { cn } from "@/lib/utils";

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
    href: "/hospital/settings",
    label: messages.hospital.nav.settings,
    Icon: Settings,
  },
] as const;

function isNavActive(pathname: string, href: string) {
  if (pathname === href) return true;
  return pathname.startsWith(`${href}/`);
}

export function HospitalShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { staff, logout } = useStaffAuth();

  return (
    <div className="flex min-h-dvh flex-col bg-slate-50 md:flex-row">
      <aside className="hidden min-h-dvh w-56 shrink-0 self-stretch bg-red-600 md:flex md:flex-col">
        {/* Match main header h-14 so the top borders share one line */}
        <div className="flex h-14 items-center gap-2 border-b border-red-500/50 px-4 text-white">
          <Droplets aria-hidden className="size-5" />
          <span className="text-sm font-semibold">{messages.app.name}</span>
        </div>
        <nav
          aria-label={messages.hospital.nav.primary}
          className="flex flex-1 flex-col gap-1 p-3"
        >
          {NAV.map(({ href, label, Icon }) => {
            const active = isNavActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex h-11 items-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white",
                  active
                    ? "bg-white text-red-700"
                    : "text-red-50 hover:bg-white/15 hover:text-white",
                )}
              >
                <Icon aria-hidden className="size-4" />
                {label}
              </Link>
            );
          })}
        </nav>
      </aside>

      <div className="flex min-h-dvh min-w-0 flex-1 flex-col bg-slate-50">
        <header className="flex h-14 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold leading-tight text-slate-900">
              {staff?.hospital.name ?? messages.hospital.shell.hospitalFallback}
            </p>
            <p className="truncate text-xs leading-tight text-slate-500">
              {staff?.name ?? ""}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-9 shrink-0"
            onClick={() => void logout()}
          >
            <LogOut aria-hidden className="mr-2 size-4" />
            {messages.hospital.shell.logout}
          </Button>
        </header>

        <nav
          aria-label={messages.hospital.nav.primary}
          className="flex gap-1 overflow-x-auto border-b border-slate-200 bg-white px-2 py-2 md:hidden"
        >
          {NAV.map(({ href, label, Icon }) => {
            const active = isNavActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex h-11 shrink-0 items-center gap-2 rounded-lg px-3 text-sm font-medium",
                  active
                    ? "bg-red-50 text-red-700"
                    : "text-slate-600 hover:bg-slate-50",
                )}
              >
                <Icon aria-hidden className="size-4" />
                {label}
              </Link>
            );
          })}
        </nav>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 md:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
