"use client";

import Link from "next/link";
import { Bell, BellRing, Check, Info } from "lucide-react";

import type { Donor, DonorRequestView } from "@/lib/api/donor";
import { messages } from "@/lib/i18n/messages";
import { useActiveRequests } from "@/lib/queries/donor";
import { cn } from "@/lib/utils";
import { cardDelayStyle, cardMotionClass } from "./card-motion";
import { EmptyState } from "@/components/shared/query-states";

export interface RecentNotificationsCardProps {
  donor: Donor;
}

type NotificationItem = {
  id: string;
  text: string;
  href?: string;
  tone: "success" | "info" | "amber";
};

export function RecentNotificationsCard({
  donor,
}: RecentNotificationsCardProps) {
  const { data: requests } = useActiveRequests(true);
  const items = buildNotifications(donor, requests);

  return (
    <section
      className={cardMotionClass("flex h-full flex-col p-4 sm:p-5")}
      style={cardDelayStyle(280)}
      aria-labelledby="recent-notifications-title"
    >
      <div className="flex items-center justify-between gap-3">
        <h2
          id="recent-notifications-title"
          className="text-lg font-semibold text-foreground"
        >
          {messages.dashboard.recentNotificationsTitle}
        </h2>
      </div>

      {items.length === 0 ? (
        <EmptyState
          className="mt-4"
          preview="list"
          icon={<BellRing aria-hidden className="size-5" />}
          title={messages.pages.empty.notificationsTitle}
          message={messages.pages.empty.notificationsBody}
          action={
            <Link
              href="/inbox"
              className="inline-flex h-11 items-center rounded-lg px-3 text-sm font-medium text-primary underline-offset-4 hover:underline"
            >
              {messages.pages.empty.openInbox}
            </Link>
          }
        />
      ) : (
        <ul className="relative z-1 mt-4 flex flex-1 flex-col gap-2">
          {items.map((item) => (
            <li key={item.id}>
              {item.href ? (
                <Link
                  href={item.href}
                  className={notificationRowClass(item.tone)}
                >
                  <NotificationIcon tone={item.tone} />
                  <p className="min-w-0 flex-1 text-sm text-foreground">
                    {item.text}
                  </p>
                </Link>
              ) : (
                <div className={notificationRowClass(item.tone)}>
                  <NotificationIcon tone={item.tone} />
                  <p className="min-w-0 flex-1 text-sm text-foreground">
                    {item.text}
                  </p>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const ROW_HOVER: Record<NotificationItem["tone"], string> = {
  success: "hover:bg-emerald-100",
  info: "hover:bg-sky-100",
  amber: "hover:bg-amber-100",
};

function notificationRowClass(tone: NotificationItem["tone"]) {
  return cn(
    "flex items-start gap-3 rounded-lg bg-transparent px-2.5 py-2.5 transition-colors duration-150",
    ROW_HOVER[tone],
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
  );
}

function buildNotifications(
  donor: Donor,
  requests: DonorRequestView[] | undefined,
): NotificationItem[] {
  const items: NotificationItem[] = [];

  items.push({
    id: "availability",
    tone: "success",
    text: donor.is_available
      ? messages.dashboard.notifAvailabilityActive
      : messages.dashboard.notifAvailabilityPaused,
  });

  for (const request of (requests ?? []).slice(0, 2)) {
    if (request.id == null) continue;
    const bloodType = request.blood_type;
    const typeLabel =
      bloodType && bloodType !== "any" ? bloodType : null;
    items.push({
      id: `request-${request.id}`,
      tone: "info",
      href: `/requests/${request.id}`,
      text: typeLabel
        ? messages.dashboard.notifNewRequestTyped(typeLabel)
        : messages.dashboard.notifNewRequest,
    });
  }

  if ((donor.total_donations ?? 0) > 0) {
    items.push({
      id: "thank-you",
      tone: "amber",
      href: "/profile",
      text: messages.dashboard.notifThankYou,
    });
  }

  return items.slice(0, 3);
}

function NotificationIcon({
  tone,
}: {
  tone: NotificationItem["tone"];
}) {
  const styles =
    tone === "success"
      ? "bg-emerald-50 text-emerald-600"
      : tone === "info"
        ? "bg-sky-50 text-sky-600"
        : "bg-amber-50 text-amber-600";

  return (
    <span
      className={cn(
        "inline-flex size-9 shrink-0 items-center justify-center rounded-full",
        styles,
      )}
      aria-hidden
    >
      {tone === "success" ? (
        <Check className="size-4" strokeWidth={2.5} />
      ) : tone === "info" ? (
        <Info className="size-4" />
      ) : (
        <Bell className="size-4" />
      )}
    </span>
  );
}
