import Link from "next/link";
import { Droplets } from "lucide-react";

import { messages } from "@/lib/i18n/messages";

import { CentresList } from "./centres-list";

export default function CentresPage() {
  return (
    <div className="dashboard-surface min-h-full">
      <section className="flex w-full flex-1 flex-col gap-5 px-4 pt-8 pb-6 sm:px-6 md:px-8 2xl:px-10">
        <header className="flex flex-col gap-4">
          <Link
            href="/dashboard"
            className="flex w-fit items-center gap-2 text-brand transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            aria-label={messages.app.name}
          >
            <Droplets aria-hidden className="size-6" />
            <span className="text-sm font-semibold">{messages.app.name}</span>
          </Link>
          <div className="flex flex-col gap-1">
            <h1 className="text-2xl font-semibold text-foreground">
              {messages.centres.title}
            </h1>
            <p className="max-w-2xl text-sm text-muted-foreground">
              {messages.centres.subtitle}
            </p>
          </div>
        </header>
        <CentresList />
      </section>
    </div>
  );
}
