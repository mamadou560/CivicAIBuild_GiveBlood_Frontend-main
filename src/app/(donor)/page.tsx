import Link from "next/link";
import { Droplets } from "lucide-react";

import { messages } from "@/lib/i18n/messages";

export default function LandingPage() {
  return (
    <div className="landing-surface relative min-h-[calc(100dvh-4rem)] bg-transparent">
      <section className="relative z-1 mx-auto flex w-full max-w-xl flex-col gap-8 px-4 py-10 md:py-16">
        <Link
          href="/"
          className="flex items-center gap-3 text-red-600 transition-colors hover:text-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500"
          aria-label={`${messages.app.name} — ${messages.nav.home}`}
        >
          <Droplets aria-hidden className="size-8" />
          <span className="text-lg font-semibold">{messages.app.name}</span>
        </Link>
        <div className="flex flex-col gap-4">
          <h1 className="text-3xl font-semibold leading-tight text-slate-900 md:text-4xl">
            <span className="text-red-600">{messages.landing.heroTitleLead}</span>
            {messages.landing.heroTitleRest}
          </h1>
          <p className="text-base leading-relaxed text-slate-600">
            {messages.landing.heroBody}
          </p>
        </div>
        <div className="flex flex-col gap-3">
          <Link
            href="/register"
            className="flex h-12 items-center justify-center rounded-lg bg-red-600 px-5 text-sm font-medium text-white transition-colors hover:bg-red-600/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500"
          >
            {messages.landing.registerCta}
          </Link>
          <Link
            href="/login"
            className="flex h-12 items-center justify-center rounded-lg px-5 text-sm font-medium text-slate-700 transition-colors hover:bg-card/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500"
          >
            {messages.landing.loginCta}
          </Link>
        </div>
        <Link
          href="/faq"
          className="self-start text-sm font-medium text-red-600 underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500"
        >
          {messages.landing.faqCta}
        </Link>
      </section>
    </div>
  );
}
