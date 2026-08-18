import Link from "next/link";
import { WifiOff } from "lucide-react";

import { messages } from "@/lib/i18n/messages";

export const metadata = {
  title: "Offline — GiveBlood",
};

export default function OfflinePage() {
  return (
    <section className="mx-auto flex w-full max-w-md flex-col items-center gap-4 px-4 py-16 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-slate-100 text-slate-500">
        <WifiOff aria-hidden className="size-7" />
      </span>
      <h1 className="text-xl font-semibold text-slate-900">
        {messages.pwa.offlineTitle}
      </h1>
      <p className="text-sm text-slate-600">{messages.pwa.offlineBody}</p>
      <nav className="mt-2 flex flex-wrap justify-center gap-2">
        <Link
          href="/centres"
          className="inline-flex h-11 items-center justify-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500"
        >
          {messages.pwa.offlineCentres}
        </Link>
        <Link
          href="/faq"
          className="inline-flex h-11 items-center justify-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500"
        >
          {messages.pwa.offlineFaq}
        </Link>
      </nav>
    </section>
  );
}
