"use client";

import Link from "next/link";
import { Bell, Check, Info } from "lucide-react";

import type { Donor, DonorRequestView } from "@/lib/api/donor";
import { messages } from "@/lib/i18n/messages";
import { useActiveRequests } from "@/lib/queries/donor";
import { cn } from "@/lib/utils";
import { cardAccentProps, cardDelayStyle, cardMotionClass } from "./card-motion";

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
      className={cardMotionClass(
        "flex h-full flex-col rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-5",
      )}
      style={cardDelayStyle(280)}
      {...cardAccentProps("red")}
      aria-labelledby="recent-notifications-title"
    >
      <div className="flex items-center justify-between gap-3">
        <h2
          id="recent-notifications-title"
          className="text-lg font-semibold text-slate-900"
        >
          {messages.dashboard.recentNotificationsTitle}
        </h2>
      </div>

      {items.length === 0 ? (
        <p className="mt-4 flex-1 rounded-lg bg-slate-50 px-3 py-10 text-center text-sm text-slate-500">
          {messages.dashboard.recentNotificationsEmpty}
        </p>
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
                  <p className="min-w-0 flex-1 text-sm text-slate-700">
                    {item.text}
                  </p>
                </Link>
              ) : (
                <div className={notificationRowClass(item.tone)}>
                  <NotificationIcon tone={item.tone} />
                  <p className="min-w-0 flex-1 text-sm text-slate-700">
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
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500",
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
