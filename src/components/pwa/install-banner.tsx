"use client";

import { Download, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { messages } from "@/lib/i18n/messages";
import { usePwa } from "@/lib/pwa/pwa-context";

export function InstallBanner() {
  const { canInstall, dismissed, install, dismiss } = usePwa();

  if (!canInstall || dismissed) return null;

  return (
    <aside
      role="region"
      aria-label={messages.pwa.installTitle}
      className="relative flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4"
    >
      <span
        aria-hidden
        className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-red-100 text-red-600"
      >
        <Download className="size-5" />
      </span>
      <div className="flex-1 pr-6">
        <p className="text-sm font-semibold text-slate-900">
          {messages.pwa.installTitle}
        </p>
        <p className="mt-0.5 text-xs text-slate-600">
          {messages.pwa.installBody}
        </p>
        <div className="mt-3 flex gap-2">
          <Button type="button" size="sm" onClick={install}>
            {messages.pwa.install}
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={dismiss}>
            {messages.pwa.notNow}
          </Button>
        </div>
      </div>
      <button
        type="button"
        onClick={dismiss}
        aria-label={messages.pwa.dismiss}
        className="absolute right-3 top-3 flex size-6 items-center justify-center rounded text-slate-400 transition-colors hover:bg-slate-200 hover:text-slate-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500"
      >
        <X aria-hidden className="size-4" />
      </button>
    </aside>
  );
}
