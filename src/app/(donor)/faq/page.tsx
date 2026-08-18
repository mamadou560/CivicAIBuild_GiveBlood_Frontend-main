import { messages } from "@/lib/i18n/messages";

import { FaqAccordion } from "./faq-accordion";

export default function FaqPage() {
  return (
    <section className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 py-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold text-slate-900 md:text-3xl">
          {messages.faq.title}
        </h1>
        <p className="text-sm text-slate-600">{messages.faq.subtitle}</p>
      </header>
      <FaqAccordion />
    </section>
  );
}
