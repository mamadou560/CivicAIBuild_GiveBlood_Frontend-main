"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Building2,
  ClipboardList,
  Droplets,
  LayoutDashboard,
  LogOut,
  Menu,
  Users,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useAdminAuth } from "@/lib/auth/admin-auth-context";
import { messages } from "@/lib/i18n/messages";
import { cn } from "@/lib/utils";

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
] as const;

function isNavActive(pathname: string, href: string) {
  if (pathname === href) return true;
  return pathname.startsWith(`${href}/`);
}

function roleLabel(role: string | undefined) {
  if (role === "moh_viewer") return messages.admin.roles.mohViewer;
  return messages.admin.roles.superAdmin;
}

function NavLinks({
  pathname,
  onNavigate,
  variant,
}: {
  pathname: string;
  onNavigate?: () => void;
  variant: "sidebar" | "sheet";
}) {
  return (
    <nav
      aria-label={messages.admin.nav.primary}
      className="flex flex-1 flex-col gap-1 p-3"
    >
      {NAV.map(({ href, label, Icon }) => {
        const active = isNavActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            onClick={onNavigate}
            className={cn(
              "inline-flex h-11 items-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white",
              variant === "sidebar" || variant === "sheet"
                ? active
                  ? "bg-primary text-primary-foreground"
                  : "text-white/80 hover:bg-white/10 hover:text-white"
                : undefined,
            )}
          >
            <Icon aria-hidden className="size-4" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { admin, logout } = useAdminAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-dvh flex-col bg-slate-50 md:flex-row">
      <aside className="hidden min-h-dvh w-56 shrink-0 self-stretch bg-navy md:flex md:flex-col">
        <div className="flex h-14 items-center border-b border-white/15 px-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-white transition-colors hover:text-white/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            aria-label={`${messages.app.name} — ${messages.nav.home}`}
          >
            <Droplets aria-hidden className="size-5" />
            <span className="text-sm font-semibold">{messages.app.name}</span>
          </Link>
        </div>
        <NavLinks pathname={pathname} variant="sidebar" />
      </aside>

      <div className="flex min-h-dvh min-w-0 flex-1 flex-col bg-slate-50">
        <header className="flex h-14 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4">
          <div className="flex min-w-0 items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-11 w-11 shrink-0 md:hidden"
              aria-label={messages.admin.shell.openNav}
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen(true)}
            >
              <Menu aria-hidden className="size-5" />
            </Button>
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetContent side="left" showCloseButton>
                <SheetHeader>
                  <SheetTitle className="flex items-center gap-2 p-0">
                    <Link
                      href="/"
                      className="inline-flex items-center gap-2 text-inherit no-underline"
                      aria-label={`${messages.app.name} — ${messages.nav.home}`}
                      onClick={() => setMobileOpen(false)}
                    >
                      <Droplets aria-hidden className="size-5" />
                      {messages.app.name}
                    </Link>
                  </SheetTitle>
                </SheetHeader>
                <NavLinks
                  pathname={pathname}
                  variant="sheet"
                  onNavigate={() => setMobileOpen(false)}
                />
              </SheetContent>
            </Sheet>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold leading-tight text-slate-900">
                {messages.admin.shell.title}
              </p>
              <p className="truncate text-xs leading-tight text-slate-500">
                {admin?.name ?? ""}
                {admin?.role ? ` · ${roleLabel(admin.role)}` : ""}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-9 shrink-0"
            onClick={() => void logout()}
          >
            <LogOut aria-hidden className="mr-2 size-4" />
            {messages.admin.shell.logout}
          </Button>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 md:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
