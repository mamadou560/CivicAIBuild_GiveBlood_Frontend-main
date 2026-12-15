"use client";

import { useState } from "react";
import Link from "next/link";
import {
  BellRing,
  CheckCheck,
  CircleCheck,
  HandHeart,
  Hourglass,
  Info,
  Mail,
  type LucideIcon,
} from "lucide-react";

import { DonorPage } from "@/components/donor/donor-page";
import { EmptyState, ErrorState } from "@/components/shared/query-states";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/lib/auth/auth-context";
import { useInboxSeen } from "@/lib/donor/inbox-seen";
import { messages } from "@/lib/i18n/messages";
import { useInbox } from "@/lib/queries/donor";
import { formatDateTime } from "@/lib/reports/date-range";
import type { InboxItem } from "@/lib/supabase/donor-history";
import { cn } from "@/lib/utils";

const t = messages.pages.inbox;

type Filter = "all" | "alerts" | "updates";

const TYPE_ICON: Record<InboxItem["type"], LucideIcon> = {
  emergency_alert: BellRing,
  response_confirm: CircleCheck,
  request_update: Info,
  donation_confirm: HandHeart,
  eligibility_reminder: Hourglass,
  welcome: Mail,
};

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: t.filterAll },
  { value: "alerts", label: t.filterAlerts },
  { value: "updates", label: t.filterUpdates },
];

export function InboxView() {
  const { donor } = useAuth();
  const inbox = useInbox();
  const { seenAt, markAllRead } = useInboxSeen(donor?.id ?? null);
  const [filter, setFilter] = useState<Filter>("all");

  const items = inbox.data ?? [];
  const visible = items.filter((item) =>
    filter === "all"
      ? true
      : filter === "alerts"
        ? item.type === "emergency_alert"
        : item.type !== "emergency_alert",
  );
  const isNew = (item: InboxItem) => seenAt == null || item.createdAt > seenAt;
  const unread = items.filter(isNew).length;

  return (
    <DonorPage
      title={t.title}
      description={t.subtitle}
      actions={
        unread > 0 ? (
          <Button type="button" variant="outline" className="h-11" onClick={markAllRead}>
            <CheckCheck aria-hidden />
            {t.markAllRead}
          </Button>
        ) : null
      }
    >
      <div role="radiogroup" aria-label={t.filterLabel} className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            role="radio"
            aria-checked={filter === f.value}
            onClick={() => setFilter(f.value)}
            className={cn(
              "inline-flex h-11 items-center rounded-full border px-4 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              filter === f.value
                ? "border-transparent bg-primary text-primary-foreground"
                : "border-border bg-card text-muted-foreground hover:text-foreground",
            )}
          >
            {f.label}
          </button>
        ))}
        {unread > 0 ? (
          <span className="ml-auto self-center text-sm font-medium text-primary">
            {t.unreadCount(unread)}
          </span>
        ) : null}
      </div>

      {inbox.isPending ? (
        <div className="flex flex-col gap-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-24 w-full rounded-2xl" />
          ))}
        </div>
      ) : inbox.isError ? (
        <ErrorState onRetry={() => void inbox.refetch()} />
      ) : visible.length === 0 ? (
        <EmptyState preview="list" title={messages.pages.empty.inboxTitle} message={items.length === 0 ? t.empty : t.emptyFiltered} />
      ) : (
        <ul className="flex flex-col gap-3">
          {visible.map((item) => {
            const Icon = TYPE_ICON[item.type];
            const fresh = isNew(item);
            const alert = item.type === "emergency_alert";
            return (
              <li
                key={item.id}
                className={cn(
                  "surface flex gap-4 rounded-2xl p-4",
                  fresh && "border-primary/30",
                )}
              >
                <span
                  className={cn(
                    "inline-flex size-11 shrink-0 items-center justify-center rounded-xl",
                    alert ? "bg-emergency-light text-emergency" : "bg-muted text-muted-foreground",
                  )}
                >
                  <Icon aria-hidden className="size-5" />
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-foreground">{t.type[item.type]}</p>
                    {fresh ? (
                      <span className="rounded-full bg-primary px-2 py-0.5 text-[0.6875rem] font-semibold text-primary-foreground">
                        {t.newLabel}
                      </span>
                    ) : null}
                    {item.status === "failed" ? (
                      <span className="rounded-full bg-muted px-2 py-0.5 text-[0.6875rem] font-medium text-muted-foreground">
                        {t.notDelivered}
                      </span>
                    ) : null}
                  </div>
                  <p className="text-sm whitespace-pre-line text-muted-foreground">{item.body}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-muted-foreground">
                    <time dateTime={item.createdAt}>{formatDateTime(item.createdAt)}</time>
                    <span>{t.via(t.channel[item.channel])}</span>
                    {alert && item.requestId != null ? (
                      <Link
                        href={`/requests/${item.requestId}`}
                        className={cn(buttonVariants({ variant: "outline", size: "sm" }), "ml-auto h-9")}
                      >
                        {t.viewRequest}
                      </Link>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </DonorPage>
  );
}
