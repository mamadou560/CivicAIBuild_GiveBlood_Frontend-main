import Link from "next/link";
import { redirect } from "next/navigation";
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

/** Kicker, heading with one highlighted phrase, and a lede: the reference's section pattern. */
function SectionHeading({
  id,
  eyebrow,
  lead,
  em,
  subtitle,
}: {
  id: string;
  eyebrow: string;
  lead: string;
  em: string;
  subtitle?: string;
}) {
  return (
    <div className="flex flex-col gap-4">
      <p className="eyebrow">{eyebrow}</p>
      <h2 id={id} className="max-w-[19ch] font-display text-[clamp(1.8rem,1.1rem+2.4vw,3.6rem)] leading-[1.1] font-bold tracking-[-0.03em] text-foreground">
        {lead}
        <em>{em}</em>
      </h2>
      {subtitle ? <p className="max-w-[60ch] text-lg text-muted-foreground">{subtitle}</p> : null}
    </div>
  );
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // Supabase falls back to the site root when a redirect URL isn't allowed.
  // Send sign-in codes on to the callback so the link still works.
  const params = await searchParams;
  if (typeof params.code === "string" || typeof params.token_hash === "string") {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (typeof value === "string") query.set(key, value);
    }
    redirect(`/auth/callback?${query.toString()}`);
  }

  const year = new Date().getFullYear();

  return (
    <div className="flex min-h-dvh flex-col">
      <HomeNavbar />

      <main className="flex flex-1 flex-col">
        {/* Hero */}
        <section aria-labelledby="hero-title" className={cn(container, "grid items-center gap-12 py-14 md:py-20 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]")}>
          <div className="flex flex-col gap-6">
            <p className="eyebrow">
              <MapPin aria-hidden className="size-3.5" />
              {t.hero.eyebrow}
            </p>
            <h1
              id="hero-title"
              className="max-w-[14ch] font-display text-[clamp(2.75rem,1.4rem+5vw,6rem)] leading-[0.95] font-extrabold tracking-[-0.045em] text-foreground"
            >
              <em>{t.hero.titleLead}</em>
              {t.hero.titleRest}
            </h1>
            <div aria-hidden className="h-0.5 w-[min(560px,58%)] bg-linear-to-r from-[#f43f5e] to-transparent" />
            <p className="max-w-[60ch] text-lg text-muted-foreground md:text-xl">{t.hero.body}</p>
            <HeroActions />
          </div>

          <HeroPreview />
        </section>

        {/* Facts */}
        <section aria-labelledby="facts-title" className="border-y border-border bg-card">
          <h2 id="facts-title" className="sr-only">
            {t.facts.title}
          </h2>
          <dl className={cn(container, "grid grid-cols-2 gap-6 py-10 lg:grid-cols-4")}>
            {t.facts.items.map((f) => (
              <div key={f.label} className="flex flex-col gap-2 border-l border-border-strong pl-5">
                <dt className="order-2 text-sm text-muted-foreground">{f.label}</dt>
                <dd className="order-1 font-display text-[clamp(1.75rem,1.2rem+1.6vw,2.5rem)] leading-none font-extrabold tracking-[-0.04em] text-brand tabular-nums">
                  {f.value}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        {/* How it works */}
        <section id="how-it-works" aria-labelledby="how-title" className={cn(container, "flex scroll-mt-20 flex-col gap-10 py-16 md:py-24")}>
          <SectionHeading id="how-title" eyebrow={t.how.eyebrow} lead={t.how.titleLead} em={t.how.titleEm} subtitle={t.how.subtitle} />
          <ol className="grid gap-4 md:grid-cols-3">
            {t.how.steps.map((step, i) => {
              const Icon = STEP_ICONS[i];
              return (
                <li key={step.title} className="surface flex flex-col gap-4 rounded-md p-6 md:p-7">
                  <div className="flex items-center justify-between">
                    <span className="label-mono">
                      {t.how.stepLabel} {String(i + 1).padStart(2, "0")}
                    </span>
                    <Icon aria-hidden className="size-5 text-brand" />
                  </div>
                  <h3 className="font-display text-xl leading-tight font-bold tracking-[-0.02em] text-foreground">{step.title}</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">{step.body}</p>
                </li>
              );
            })}
          </ol>
        </section>

        {/* Audiences */}
        <section id="who-its-for" aria-labelledby="audiences-title" className="scroll-mt-20 border-y border-border bg-card">
          <div className={cn(container, "flex flex-col gap-10 py-16 md:py-24")}>
            <SectionHeading id="audiences-title" eyebrow={t.audiences.eyebrow} lead={t.audiences.titleLead} em={t.audiences.titleEm} subtitle={t.audiences.subtitle} />
            <div className="grid gap-4 lg:grid-cols-3">
              {t.audiences.items.map((a) => {
                const Icon = AUDIENCE_ICONS[a.key];
                return (
                  <article
                    key={a.key}
                    className={cn(
                      "flex flex-col gap-4 rounded-md p-6 md:p-7",
                      a.key === "donors" ? "surface-accent" : "surface bg-background",
                    )}
                  >
                    <Icon aria-hidden className="size-6 text-brand" />
                    <h3 className="font-display text-xl leading-tight font-bold tracking-[-0.02em] text-foreground">{a.title}</h3>
                    <p className="text-sm leading-relaxed text-muted-foreground">{a.body}</p>
                    <ul className="mt-auto flex flex-col gap-2.5 border-t border-border pt-4">
                      {a.points.map((p) => (
                        <li key={p} className="flex items-center gap-2.5 text-sm text-foreground">
                          <CircleCheck aria-hidden className="size-4 shrink-0 text-brand" />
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
          <div className="surface grid gap-10 rounded-md p-6 sm:p-10 lg:grid-cols-2 lg:items-center">
            <div className="flex flex-col gap-4">
              <p className="eyebrow">
                <ClipboardCheck aria-hidden className="size-3.5" />
                {t.eligibility.eyebrow}
              </p>
              <h2 id="eligibility-title" className="font-display text-[clamp(1.8rem,1.1rem+2.4vw,3.6rem)] leading-[1.1] font-bold tracking-[-0.03em] text-foreground">
                {t.eligibility.titleLead}
                <em>{t.eligibility.titleEm}</em>
              </h2>
              <p className="max-w-[60ch] text-lg text-muted-foreground">{t.eligibility.body}</p>
              <Link href="/eligibility" className={cn(buttonVariants({ size: "lg" }), "h-12 w-fit px-6")}>
                {t.eligibility.cta}
              </Link>
            </div>
            <ul className="grid gap-3 sm:grid-cols-2">
              {t.eligibility.points.map((p) => (
                <li key={p} className="flex items-center gap-3 rounded-md border border-border bg-background px-4 py-4 text-sm font-medium text-foreground">
                  <CircleCheck aria-hidden className="size-5 shrink-0 text-brand" />
                  {p}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" aria-labelledby="faq-title" className={cn(container, "grid scroll-mt-20 gap-10 pb-16 md:pb-24 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]")}>
          <div className="flex flex-col gap-4">
            <SectionHeading id="faq-title" eyebrow={t.faq.eyebrow} lead={t.faq.titleLead} em={t.faq.titleEm} subtitle={t.faq.subtitle} />
            <Link href="/faq" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "w-fit")}>
              {t.faq.more}
            </Link>
          </div>
          <div className="flex flex-col gap-3">
            {FAQ_PREVIEW.map((item) => (
              <details key={item.id} className="surface group rounded-md px-5 py-1 [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 py-3 text-base font-medium text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                  {item.question}
                  <span aria-hidden className="font-mono text-xl text-brand transition-transform group-open:rotate-45">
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
          <div className="surface-accent flex flex-col gap-8 rounded-md px-6 py-12 sm:px-12 md:flex-row md:items-end md:justify-between md:py-16">
            <div className="flex max-w-3xl flex-col gap-4">
              <p className="eyebrow">{t.cta.eyebrow}</p>
              <h2 id="cta-title" className="font-display text-[clamp(1.8rem,1.1rem+2.4vw,3.6rem)] leading-[1.1] font-bold tracking-[-0.03em] text-foreground">
                {t.cta.titleLead}
                <em>{t.cta.titleEm}</em>
              </h2>
              <p className="max-w-[60ch] text-lg text-muted-foreground">{t.cta.body}</p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Link href="/register" className={cn(buttonVariants({ size: "lg" }), "h-12 px-6")}>
                {t.cta.primary}
              </Link>
              <Link href="/centres" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-12 px-6")}>
                {t.cta.secondary}
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-card">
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
        <div className={cn(container, "label-mono border-t border-border py-5")}>
          {t.footer.rights(year)}
        </div>
      </footer>
    </div>
  );
}

function FooterLinks({ title, links }: { title: string; links: { href: string; label: string }[] }) {
  return (
    <nav aria-label={title} className="flex flex-col gap-2">
      <p className="label-mono">{title}</p>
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
      <div className="surface-accent relative flex flex-col gap-5 rounded-md p-6">
        <div className="flex items-center justify-between">
          <span className="label-mono">{h.previewLabel}</span>
          <UrgencyBadge urgency="urgent" size="sm" />
        </div>
        <div className="flex items-center gap-4">
          <BloodTypeBadge type="O-" />
          <div className="flex min-w-0 flex-col">
            <p className="font-display text-base font-bold tracking-[-0.01em] text-foreground">{h.previewTitle}</p>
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
      <div className="surface absolute -bottom-12 -left-4 flex items-center gap-3 rounded-md px-4 py-3 sm:-left-8">
        <span className="inline-flex size-9 items-center justify-center rounded-full bg-green-50 text-green-700">
          <Users aria-hidden className="size-4" />
        </span>
        <span className="text-sm font-medium text-foreground">{h.previewStatus}</span>
      </div>
    </figure>
  );
}
