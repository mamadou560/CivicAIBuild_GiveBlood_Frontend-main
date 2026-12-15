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
      className="card-accent relative flex items-start gap-3 rounded-xl border border-border bg-card p-4 shadow-sm"
    >
      <span
        aria-hidden
        className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-subtle text-primary"
      >
        <Download className="size-5" />
      </span>
      <div className="flex-1 pr-6">
        <p className="text-sm font-semibold text-foreground">
          {messages.pwa.installTitle}
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">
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
        className="absolute right-3 top-3 flex size-6 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-slate-100 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <X aria-hidden className="size-4" />
      </button>
    </aside>
  );
}
