"use client";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { messages } from "@/lib/i18n/messages";

export function FaqAccordion() {
  return (
    <Accordion
      multiple
      aria-label={messages.faq.title}
      className="rounded-xl border border-slate-200 bg-white px-4"
    >
      {messages.faq.items.map((item) => (
        <AccordionItem key={item.id} value={item.id}>
          <AccordionTrigger className="py-4 text-base font-medium text-slate-900">
            {item.question}
          </AccordionTrigger>
          <AccordionContent className="text-sm text-slate-600">
            <p>{item.answer}</p>
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}
