"use client";

import { useState, type ComponentType, type SVGProps } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Menu } from "lucide-react";

import { BrandMark } from "@/components/brand/brand-mark";
import { ThemeIconButton, ThemeSegmented } from "@/components/theme/theme-toggle";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useAlertWaveHeartbeat } from "@/lib/alerts/use-wave-heartbeat";
import { messages } from "@/lib/i18n/messages";
import { cn } from "@/lib/utils";

export type PortalNavItem = {
  href: string;
  label: string;
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
};

export type PortalShellProps = {
  nav: readonly PortalNavItem[];
  navLabel: string;
  /** Small line under the wordmark, e.g. "Donation Centre". */
  caption: string;
  /** Where the wordmark links to. */
  homeHref: string;
  userName: string;
  userDetail?: string;
  logoutLabel: string;
  onLogout: () => void;
  /** Extra classes for the content area. Content spans the full width by default. */
  contentClassName?: string;
  children: React.ReactNode;
};

function isNavActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return (parts[0][0] + (parts[1]?.[0] ?? "")).toUpperCase();
}

function NavList({
  nav,
  navLabel,
  pathname,
  onNavigate,
}: {
  nav: readonly PortalNavItem[];
  navLabel: string;
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <nav aria-label={navLabel} className="flex flex-col gap-1">
      {nav.map(({ href, label, Icon }) => {
        const active = isNavActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            onClick={onNavigate}
            className={cn(
              "group inline-flex h-11 items-center gap-3 rounded-md px-3 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              active
                ? "bg-primary-subtle text-brand ring-1 ring-primary/35 ring-inset"
                : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground",
            )}
          >
            <Icon
              aria-hidden
              className={cn(
                "size-[1.125rem] shrink-0",
                active ? "" : "opacity-80 group-hover:opacity-100",
              )}
            />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

function UserFooter({
  userName,
  userDetail,
  logoutLabel,
  onLogout,
}: Pick<PortalShellProps, "userName" | "userDetail" | "logoutLabel" | "onLogout">) {
  return (
    <div className="flex flex-col gap-3">
      <ThemeSegmented />
      <div className="flex items-center gap-3 rounded-2xl bg-foreground/4 p-2.5">
        <span
          aria-hidden
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-subtle text-xs font-semibold text-primary"
        >
          {initials(userName)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-foreground">
            {userName}
          </p>
          {userDetail ? (
            <p className="truncate text-xs text-muted-foreground">
              {userDetail}
            </p>
          ) : null}
        </div>
        <button
          type="button"
          onClick={onLogout}
          aria-label={logoutLabel}
          title={logoutLabel}
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors outline-none hover:bg-foreground/5 hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <LogOut aria-hidden className="size-4" />
        </button>
      </div>
    </div>
  );
}

/**
 * Staff portal layout: full-height sidebar flush to the window edge on desktop, glass top bar with
 * a slide-out menu on mobile. Content stays on solid surfaces.
 */
export function PortalShell({
  nav,
  navLabel,
  caption,
  homeHref,
  userName,
  userDetail,
  logoutLabel,
  onLogout,
  contentClassName,
  children,
}: PortalShellProps) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  useAlertWaveHeartbeat();

  return (
    <div className="min-h-dvh">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-border bg-card p-3 md:flex">
        <Link
          href={homeHref}
          className="mb-5 rounded-xl px-2 pt-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <BrandMark caption={caption} />
        </Link>
        <div className="flex-1 overflow-y-auto">
          <NavList nav={nav} navLabel={navLabel} pathname={pathname} />
        </div>
        <UserFooter
          userName={userName}
          userDetail={userDetail}
          logoutLabel={logoutLabel}
          onLogout={onLogout}
        />
      </aside>

      <header className="glass sticky top-0 z-30 flex h-16 items-center justify-between gap-3 rounded-none border-x-0 border-t-0 px-3 md:hidden">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            aria-label={messages.nav.openMenu}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(true)}
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl text-foreground outline-none hover:bg-foreground/5 focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <Menu aria-hidden className="size-5" />
          </button>
          <Link href={homeHref} className="min-w-0 rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
            <BrandMark caption={caption} />
          </Link>
        </div>
        <ThemeIconButton variant="plain" />
      </header>

      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="left" showCloseButton>
          <SheetHeader>
            <SheetTitle>
              <BrandMark caption={caption} />
            </SheetTitle>
          </SheetHeader>
          <div className="flex-1 overflow-y-auto p-3">
            <NavList
              nav={nav}
              navLabel={navLabel}
              pathname={pathname}
              onNavigate={() => setMenuOpen(false)}
            />
          </div>
          <div className="p-3">
            <UserFooter
              userName={userName}
              userDetail={userDetail}
              logoutLabel={logoutLabel}
              onLogout={onLogout}
            />
          </div>
        </SheetContent>
      </Sheet>

      <main className="flex min-h-dvh w-full flex-col md:pl-64">
        <div className={cn("flex w-full flex-1 flex-col px-4 pt-6 pb-10 sm:px-6 md:px-8 md:pt-8 2xl:px-10", contentClassName)}>
          <p className="eyebrow mb-5">{caption}</p>
          {children}
        </div>
      </main>
    </div>
  );
}
