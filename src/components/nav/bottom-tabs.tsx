"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { HelpCircle, Heart, MapPin, User } from "lucide-react";
import type { ComponentType, SVGProps } from "react";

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

export function BottomTabs() {
  const pathname = usePathname();
  const { status } = useAuth();

  if (pathname.startsWith("/requests/")) return null;

  const thirdTab = status === "unauthenticated" ? FAQ_TAB : PROFILE_TAB;
  const tabs: readonly Tab[] = [HOME_TAB, CENTRES_TAB, thirdTab];
  const isLanding = pathname === "/";

  return (
    <nav
      aria-label="Primary"
      className={cn(
        "sticky bottom-0 left-0 right-0 z-20 w-full border-t",
        isLanding
          ? "border-red-100/70 bg-transparent"
          : "border-slate-200 bg-white",
      )}
    >
      <ul className="mx-auto flex w-full max-w-xl items-stretch justify-around">
        {tabs.map(({ href, label, Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-16 min-h-[44px] flex-col items-center justify-center gap-1 text-xs font-medium",
                  active
                    ? "text-primary"
                    : "text-slate-500 hover:text-slate-900",
                )}
              >
                <Icon aria-hidden className="size-5" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
