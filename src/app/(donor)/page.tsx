import Link from "next/link";
import {
  BellRing,
  Building2,
  CircleCheck,
  ClipboardCheck,
  HeartHandshake,
  Landmark,
  MapPin,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";

import { BloodTypeBadge, UrgencyBadge } from "@/components/badges";
import { BrandMark } from "@/components/brand/brand-mark";
import { HeroActions, HomeNavbar } from "@/components/home/home-navbar";
import { buttonVariants } from "@/components/ui/button";
import { messages } from "@/lib/i18n/messages";
import { cn } from "@/lib/utils";

const t = messages.home;
const STEP_ICONS: LucideIcon[] = [UserPlus, BellRing, HeartHandshake];
const AUDIENCE_ICONS: Record<string, LucideIcon> = {
  donors: Users,
  centres: Building2,
  national: Landmark,
};
const FAQ_PREVIEW = messages.faq.items.slice(0, 4);

const container = "w-full px-4 sm:px-6 lg:px-10";

function SectionHeading({ id, title, subtitle }: { id: string; title: string; subtitle?: string }) {
  return (
    <div className="flex max-w-2xl flex-col gap-2">
      <h2 id={id} className="text-2xl font-semibold tracking-tight text-foreground md:text-3xl">
        {title}
      </h2>
      {subtitle ? <p className="text-base text-muted-foreground">{subtitle}</p> : null}
    </div>
  );
}

export default function HomePage() {
  const year = new Date().getFullYear();

  return (
    <div className="flex min-h-dvh flex-col">
      <HomeNavbar />

      <main className="flex flex-1 flex-col">
        {/* Hero */}
        <section aria-labelledby="hero-title" className={cn(container, "grid items-center gap-12 py-14 md:py-20 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]")}>
          <div className="flex flex-col gap-6">
            <p className="inline-flex w-fit items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
              <MapPin aria-hidden className="size-3.5 text-primary" />
              {t.hero.eyebrow}
            </p>
            <h1 id="hero-title" className="text-4xl leading-[1.08] font-semibold tracking-tight text-foreground md:text-5xl xl:text-6xl">
              <span className="text-primary">{t.hero.titleLead}</span>
              {t.hero.titleRest}
            </h1>
            <p className="max-w-xl text-lg leading-relaxed text-muted-foreground">{t.hero.body}</p>
            <HeroActions />
          </div>

          <HeroPreview />
        </section>

        {/* Facts */}
        <section aria-labelledby="facts-title" className="border-y border-border bg-card/60">
          <h2 id="facts-title" className="sr-only">
            {t.facts.title}
          </h2>
          <dl className={cn(container, "grid grid-cols-2 gap-6 py-10 lg:grid-cols-4")}>
            {t.facts.items.map((f) => (
              <div key={f.label} className="flex flex-col gap-1">
                <dt className="order-2 text-sm text-muted-foreground">{f.label}</dt>
                <dd className="order-1 text-3xl font-semibold tracking-tight text-foreground tabular-nums">{f.value}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* How it works */}
        <section id="how-it-works" aria-labelledby="how-title" className={cn(container, "flex scroll-mt-20 flex-col gap-10 py-16 md:py-24")}>
          <SectionHeading id="how-title" title={t.how.title} subtitle={t.how.subtitle} />
          <ol className="grid gap-4 md:grid-cols-3">
            {t.how.steps.map((step, i) => {
              const Icon = STEP_ICONS[i];
              return (
                <li key={step.title} className="surface flex flex-col gap-4 rounded-3xl p-6">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex size-11 items-center justify-center rounded-2xl bg-primary-subtle text-primary">
                      <Icon aria-hidden className="size-5" />
                    </span>
                    <span aria-hidden className="text-4xl font-semibold text-foreground/10 tabular-nums">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                  </div>
                  <h3 className="text-lg font-semibold text-foreground">{step.title}</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">{step.body}</p>
                </li>
              );
            })}
          </ol>
        </section>

        {/* Audiences */}
        <section id="who-its-for" aria-labelledby="audiences-title" className="scroll-mt-20 border-y border-border bg-card/60">
          <div className={cn(container, "flex flex-col gap-10 py-16 md:py-24")}>
            <SectionHeading id="audiences-title" title={t.audiences.title} subtitle={t.audiences.subtitle} />
            <div className="grid gap-4 lg:grid-cols-3">
              {t.audiences.items.map((a) => {
                const Icon = AUDIENCE_ICONS[a.key];
                return (
                  <article key={a.key} className="surface flex flex-col gap-4 rounded-3xl p-6">
                    <span className="inline-flex size-11 items-center justify-center rounded-2xl bg-foreground text-background">
                      <Icon aria-hidden className="size-5" />
                    </span>
                    <h3 className="text-lg font-semibold text-foreground">{a.title}</h3>
                    <p className="text-sm leading-relaxed text-muted-foreground">{a.body}</p>
                    <ul className="mt-auto flex flex-col gap-2 border-t border-border pt-4">
                      {a.points.map((p) => (
                        <li key={p} className="flex items-center gap-2 text-sm text-foreground">
                          <CircleCheck aria-hidden className="size-4 shrink-0 text-primary" />
                          {p}
                        </li>
                      ))}
                    </ul>
                  </article>
                );
              })}
            </div>
            <p className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
              <Link href="/hospital/login" className="font-medium text-primary underline-offset-4 hover:underline">
                {t.audiences.staffSignIn}
              </Link>
              <Link href="/admin/login" className="font-medium text-primary underline-offset-4 hover:underline">
                {t.audiences.adminSignIn}
              </Link>
            </p>
          </div>
        </section>

        {/* Eligibility */}
        <section id="eligibility" aria-labelledby="eligibility-title" className={cn(container, "scroll-mt-20 py-16 md:py-24")}>
          <div className="surface grid gap-8 rounded-3xl p-6 sm:p-10 lg:grid-cols-2 lg:items-center">
            <div className="flex flex-col gap-4">
              <span className="inline-flex size-11 items-center justify-center rounded-2xl bg-primary-subtle text-primary">
                <ClipboardCheck aria-hidden className="size-5" />
              </span>
              <h2 id="eligibility-title" className="text-2xl font-semibold tracking-tight text-foreground md:text-3xl">
                {t.eligibility.title}
              </h2>
              <p className="text-base text-muted-foreground">{t.eligibility.body}</p>
              <Link href="/eligibility" className={cn(buttonVariants({ size: "lg" }), "h-12 w-fit px-6")}>
                {t.eligibility.cta}
              </Link>
            </div>
            <ul className="grid gap-3 sm:grid-cols-2">
              {t.eligibility.points.map((p) => (
                <li key={p} className="flex items-center gap-3 rounded-2xl bg-muted px-4 py-4 text-sm font-medium text-foreground">
                  <CircleCheck aria-hidden className="size-5 shrink-0 text-primary" />
                  {p}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" aria-labelledby="faq-title" className={cn(container, "grid scroll-mt-20 gap-10 pb-16 md:pb-24 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]")}>
          <div className="flex flex-col gap-4">
            <SectionHeading id="faq-title" title={t.faq.title} subtitle={t.faq.subtitle} />
            <Link href="/faq" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "w-fit")}>
              {t.faq.more}
            </Link>
          </div>
          <div className="flex flex-col gap-3">
            {FAQ_PREVIEW.map((item) => (
              <details key={item.id} className="surface group rounded-2xl px-5 py-1 [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 py-3 text-base font-medium text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                  {item.question}
                  <span aria-hidden className="text-xl text-muted-foreground transition-transform group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="pb-4 text-sm leading-relaxed text-muted-foreground">{item.answer}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Closing call to action */}
        <section aria-labelledby="cta-title" className={cn(container, "pb-16 md:pb-24")}>
          <div className="relative overflow-hidden rounded-3xl bg-primary px-6 py-12 text-primary-foreground sm:px-12 md:py-16">
            <div aria-hidden className="pointer-events-none absolute -top-24 -right-24 size-72 rounded-full bg-white/10" />
            <div aria-hidden className="pointer-events-none absolute -bottom-32 left-1/3 size-80 rounded-full bg-white/5" />
            <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
              <div className="flex max-w-2xl flex-col gap-3">
                <h2 id="cta-title" className="text-2xl font-semibold tracking-tight md:text-4xl">
                  {t.cta.title}
                </h2>
                <p className="text-base text-white/85">{t.cta.body}</p>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/register"
                  className="inline-flex h-12 items-center justify-center rounded-lg bg-white px-6 text-sm font-semibold text-red-700 transition-colors outline-none hover:bg-white/90 focus-visible:ring-3 focus-visible:ring-white/60"
                >
                  {t.cta.primary}
                </Link>
                <Link
                  href="/centres"
                  className="inline-flex h-12 items-center justify-center rounded-lg border border-white/40 px-6 text-sm font-semibold text-white transition-colors outline-none hover:bg-white/10 focus-visible:ring-3 focus-visible:ring-white/60"
                >
                  {t.cta.secondary}
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-card/60">
        <div className={cn(container, "grid gap-8 py-10 md:grid-cols-[minmax(0,1.5fr)_1fr_1fr]")}>
          <div className="flex flex-col gap-3">
            <BrandMark />
            <p className="max-w-sm text-sm text-muted-foreground">{t.footer.tagline}</p>
          </div>
          <FooterLinks
            title={t.footer.donors}
            links={[
              { href: "/register", label: t.footer.register },
              { href: "/login", label: t.footer.signIn },
              { href: "/eligibility", label: t.footer.eligibility },
              { href: "/faq", label: t.footer.faq },
            ]}
          />
          <FooterLinks
            title={t.footer.partners}
            links={[
              { href: "/centres", label: t.footer.centres },
              { href: "/hospital/login", label: t.audiences.staffSignIn },
              { href: "/admin/login", label: t.audiences.adminSignIn },
            ]}
          />
        </div>
        <div className={cn(container, "border-t border-border py-5 text-xs text-muted-foreground")}>
          {t.footer.rights(year)}
        </div>
      </footer>
    </div>
  );
}

function FooterLinks({ title, links }: { title: string; links: { href: string; label: string }[] }) {
  return (
    <nav aria-label={title} className="flex flex-col gap-2">
      <p className="text-sm font-semibold text-foreground">{title}</p>
      {links.map((l) => (
        <Link key={l.href} href={l.href} className="w-fit py-1 text-sm text-muted-foreground transition-colors hover:text-foreground">
          {l.label}
        </Link>
      ))}
    </nav>
  );
}

/** Illustration of a donor alert, built from real UI parts and labelled as an example. */
function HeroPreview() {
  const h = t.hero;
  return (
    <figure aria-label={h.previewLabel} className="relative mx-auto mb-10 w-full max-w-md lg:mx-0 lg:mb-0 lg:ml-auto">
      <div aria-hidden className="absolute -inset-6 -z-10 rounded-[2.5rem] bg-[radial-gradient(closest-side,var(--ambient-1),transparent)] opacity-80 dark:opacity-100" />
      <div className="surface relative flex flex-col gap-5 rounded-3xl p-6 shadow-[var(--elevation-3)]">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{h.previewLabel}</span>
          <UrgencyBadge urgency="urgent" size="sm" />
        </div>
        <div className="flex items-center gap-4">
          <BloodTypeBadge type="O-" />
          <div className="flex min-w-0 flex-col">
            <p className="text-base font-semibold text-foreground">{h.previewTitle}</p>
            <p className="text-sm text-muted-foreground">{h.previewBody}</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <span className="inline-flex h-11 items-center justify-center rounded-lg bg-primary text-sm font-medium text-primary-foreground">
            {h.previewAccept}
          </span>
          <span className="inline-flex h-11 items-center justify-center rounded-lg border border-border text-sm font-medium text-foreground">
            {h.previewDecline}
          </span>
        </div>
      </div>
      <div className="surface absolute -bottom-12 -left-4 flex items-center gap-3 rounded-2xl px-4 py-3 shadow-[var(--elevation-2)] sm:-left-8">
        <span className="inline-flex size-9 items-center justify-center rounded-full bg-green-50 text-green-700">
          <Users aria-hidden className="size-4" />
        </span>
        <span className="text-sm font-medium text-foreground">{h.previewStatus}</span>
      </div>
    </figure>
  );
}
