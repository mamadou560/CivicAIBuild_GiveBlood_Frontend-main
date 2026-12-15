"use client";

import { useState } from "react";
import Link from "next/link";
import { LayoutDashboard, Menu } from "lucide-react";

import { BrandMark } from "@/components/brand/brand-mark";
import { ThemeIconButton } from "@/components/theme/theme-toggle";
import { buttonVariants } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/lib/auth/auth-context";
import { messages } from "@/lib/i18n/messages";
import { cn } from "@/lib/utils";

const t = messages.home.nav;

/** Sign-in state decides the actions: Dashboard when signed in, otherwise Sign in + Register. */
function AuthActions({ stacked = false, onNavigate }: { stacked?: boolean; onNavigate?: () => void }) {
  const { status } = useAuth();

  if (status === "initializing") {
    return <Skeleton className={cn("h-11 rounded-lg", stacked ? "w-full" : "w-44")} />;
  }

  if (status === "authenticated") {
    return (
      <Link
        href="/dashboard"
        onClick={onNavigate}
        className={cn(buttonVariants({ size: "lg" }), stacked && "w-full")}
      >
        <LayoutDashboard aria-hidden />
        {t.dashboard}
      </Link>
    );
  }

  return (
    <div className={cn("flex gap-2", stacked && "flex-col")}>
      <Link
        href="/login"
        onClick={onNavigate}
        className={cn(buttonVariants({ variant: "ghost", size: "lg" }), stacked && "w-full")}
      >
        {t.signIn}
      </Link>
      <Link
        href="/register"
        onClick={onNavigate}
        className={cn(buttonVariants({ size: "lg" }), stacked && "w-full")}
      >
        {t.register}
      </Link>
    </div>
  );
}

export function HomeNavbar() {
  const [open, setOpen] = useState(false);

  return (
    <header className="glass sticky top-0 z-40 rounded-none border-x-0 border-t-0">
      <div className="flex h-16 w-full items-center justify-between gap-4 px-4 sm:px-6 lg:px-10">
        <Link
          href="/"
          className="rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          aria-label={`${messages.app.name}, ${messages.nav.home}`}
        >
          <BrandMark />
        </Link>

        <nav aria-label={t.label} className="hidden lg:block">
          <ul className="flex items-center gap-1">
            {t.sections.map((s) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  className="inline-flex h-11 items-center rounded-sm px-3 font-mono text-[11px] tracking-[0.18em] text-faint uppercase transition-colors outline-none hover:text-brand focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-2">
          <ThemeIconButton variant="plain" />
          <div className="hidden sm:block">
            <AuthActions />
          </div>
          <button
            type="button"
            aria-label={t.openMenu}
            aria-expanded={open}
            onClick={() => setOpen(true)}
            className="inline-flex size-11 items-center justify-center rounded-md text-foreground outline-none hover:bg-foreground/5 focus-visible:ring-3 focus-visible:ring-ring/50 lg:hidden"
          >
            <Menu aria-hidden className="size-5" />
          </button>
        </div>
      </div>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" showCloseButton>
          <SheetHeader>
            <SheetTitle>{t.menuTitle}</SheetTitle>
          </SheetHeader>
          <nav aria-label={t.label} className="flex flex-col gap-1 px-3">
            {t.sections.map((s) => (
              <a
                key={s.id}
                href={`#${s.id}`}
                onClick={() => setOpen(false)}
                className="inline-flex h-11 items-center rounded-sm px-3 font-mono text-xs tracking-[0.16em] uppercase text-foreground outline-none hover:bg-foreground/5 focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {s.label}
              </a>
            ))}
          </nav>
          <div className="mt-auto p-3">
            <AuthActions stacked onNavigate={() => setOpen(false)} />
          </div>
        </SheetContent>
      </Sheet>
    </header>
  );
}

/** Hero buttons: a signed-in donor goes straight to the dashboard. */
export function HeroActions() {
  const { status } = useAuth();
  const h = messages.home.hero;

  if (status === "authenticated") {
    return (
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Link href="/dashboard" className={cn(buttonVariants({ size: "lg" }), "h-12 px-6")}>
          <LayoutDashboard aria-hidden />
          {h.dashboardCta}
        </Link>
        <p className="text-sm text-muted-foreground">{h.signedInNote}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      <Link href="/register" className={cn(buttonVariants({ size: "lg" }), "h-12 px-6")}>
        {h.primaryCta}
      </Link>
      <Link href="/eligibility" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-12 px-6")}>
        {h.secondaryCta}
      </Link>
    </div>
  );
}
