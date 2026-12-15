"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ClipboardCheck,
  HelpCircle,
  Heart,
  History,
  Inbox,
  MapPin,
  Settings,
  User,
} from "lucide-react";
import type { ComponentType, SVGProps } from "react";

import { BrandMark } from "@/components/brand/brand-mark";
import { ThemeIconButton, ThemeSegmented } from "@/components/theme/theme-toggle";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth/auth-context";
import { messages } from "@/lib/i18n/messages";

type Tab = {
  href: string;
  label: string;
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
};

const HOME_TAB: Tab = {
  href: "/dashboard",
  label: messages.nav.home,
  Icon: Heart,
};
const CENTRES_TAB: Tab = {
  href: "/centres",
  label: messages.nav.centres,
  Icon: MapPin,
};
const PROFILE_TAB: Tab = {
  href: "/profile",
  label: messages.nav.profile,
  Icon: User,
};
const FAQ_TAB: Tab = {
  href: "/faq",
  label: messages.nav.faq,
  Icon: HelpCircle,
};
const INBOX_TAB: Tab = {
  href: "/inbox",
  label: messages.nav.inbox,
  Icon: Inbox,
};
const HISTORY_TAB: Tab = {
  href: "/history",
  label: messages.nav.history,
  Icon: History,
};
const ELIGIBILITY_TAB: Tab = {
  href: "/eligibility",
  label: messages.nav.eligibility,
  Icon: ClipboardCheck,
};
const SETTINGS_TAB: Tab = {
  href: "/settings",
  label: messages.nav.settings,
  Icon: Settings,
};

function useTabs() {
  const pathname = usePathname();
  const { status } = useAuth();
  const signedOut = status === "unauthenticated";
  // Phone tab bar stays short; the sidebar has room for everything.
  const tabs: readonly Tab[] = signedOut
    ? [HOME_TAB, CENTRES_TAB, FAQ_TAB]
    : [HOME_TAB, INBOX_TAB, CENTRES_TAB, PROFILE_TAB];
  const sidebarTabs: readonly Tab[] = signedOut
    ? [HOME_TAB, CENTRES_TAB, ELIGIBILITY_TAB, FAQ_TAB]
    : [
        HOME_TAB,
        INBOX_TAB,
        HISTORY_TAB,
        CENTRES_TAB,
        ELIGIBILITY_TAB,
        PROFILE_TAB,
        SETTINGS_TAB,
      ];
  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);
  return { pathname, tabs, sidebarTabs, isActive };
}

/**
 * Pages that take over the whole screen hide the app nav: the alert response
 * screen, and the home page, which has its own top navbar.
 */
export function useDonorNavHidden() {
  const pathname = usePathname();
  return pathname === "/" || pathname.startsWith("/requests/");
}

/** Mobile: floating glass tab bar. Hidden from md up (sidebar takes over). */
export function BottomTabs() {
  const { tabs, isActive } = useTabs();
  const hidden = useDonorNavHidden();
  if (hidden) return null;

  return (
    <nav
      aria-label={messages.nav.primary}
      className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden"
    >
      <div className="glass pointer-events-auto flex w-full max-w-md items-center gap-1 rounded-[1.75rem] p-1.5">
        <ul className="flex flex-1 items-stretch">
          {tabs.map(({ href, label, Icon }) => {
            const active = isActive(href);
            return (
              <li key={href} className="flex-1">
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-14 flex-col items-center justify-center gap-0.5 rounded-[1.375rem] text-[0.6875rem] font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                    active
                      ? "bg-primary-subtle text-primary"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon aria-hidden className="size-5" />
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
        <span aria-hidden className="h-8 w-px bg-border" />
        <ThemeIconButton variant="plain" className="size-14 rounded-[1.375rem]" />
      </div>
    </nav>
  );
}

/** Tablet and desktop: full-height sidebar flush to the window edge. */
export function DonorSidebar() {
  const { sidebarTabs, isActive } = useTabs();
  const hidden = useDonorNavHidden();
  if (hidden) return null;

  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-border bg-card p-3 md:flex">
      <Link
        href="/"
        className="mb-5 rounded-xl px-2 pt-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <BrandMark caption={messages.app.tagline} />
      </Link>
      <nav aria-label={messages.nav.primary} className="flex flex-1 flex-col gap-1">
        {sidebarTabs.map(({ href, label, Icon }) => {
          const active = isActive(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "group inline-flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                active
                  ? "bg-primary text-primary-foreground shadow-[0_1px_2px_rgb(127_29_29/0.25),0_8px_18px_-8px_rgb(166_27_27/0.6)]"
                  : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground",
              )}
            >
              <Icon aria-hidden className="size-[1.125rem] shrink-0" />
              {label}
            </Link>
          );
        })}
      </nav>
      <ThemeSegmented />
    </aside>
  );
}
