"use client";

import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Info,
  Loader2,
  MapPin,
  Navigation,
  Phone,
  Siren,
} from "lucide-react";
import { toast } from "sonner";

import { BloodTypeBadge } from "@/components/badges";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api/errors";
import type { BloodTypeWithAny, Urgency } from "@/lib/api/donor";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth/auth-context";
import { messages } from "@/lib/i18n/messages";
import {
  useDonorRequest,
  useMarkEnRoute,
  useRespondToRequest,
} from "@/lib/queries/donor";
import type { DonorRequestDetail } from "@/lib/supabase/donor-queries";

import { HospitalMap } from "./hospital-map";

const URGENCY_STYLES: Record<Urgency, { banner: string; Icon: React.ElementType }> = {
  critical: { banner: "bg-red-600 text-white", Icon: Siren },
  urgent: { banner: "bg-amber-500 text-white", Icon: Clock },
  routine: { banner: "bg-sky-600 text-white", Icon: Info },
};

export interface AlertResponseScreenProps {
  requestId: number;
}

export function AlertResponseScreen({ requestId }: AlertResponseScreenProps) {
  const { data: request, isPending, isError, error } = useDonorRequest(requestId);

  if (isPending) return <AlertSkeleton />;

  if (isError) {
    const notFound = error instanceof ApiError && error.code === "NOT_FOUND";
    return (
      <StatusScreen
        title={notFound ? messages.request.notFoundTitle : messages.errors.genericTitle}
        body={notFound ? messages.request.notFoundBody : messages.request.loadError}
      />
    );
  }

  return <AlertResponseContent request={request} />;
}

function AlertResponseContent({ request }: { request: DonorRequestDetail }) {
  const { donor } = useAuth();
  const urgency: Urgency = (request.urgency ?? "routine") as Urgency;
  const { banner, Icon: UrgencyIcon } = URGENCY_STYLES[urgency];
  const bloodType = (request.blood_type ?? "any") as BloodTypeWithAny;
  const respondedStatus = request.my_response ?? null;
  const isClosed =
    request.status === "fulfilled" ||
    request.status === "cancelled" ||
    request.status === "expired";
  const pendingResponse =
    respondedStatus == null || respondedStatus === "no_response";
  const canRespond = pendingResponse && !isClosed;
  const canAccept =
    canRespond && Boolean(donor?.is_available) && donor?.is_eligible !== false;
  const acceptBlockedReason =
    !canRespond || !donor
      ? null
      : !donor.is_available
        ? messages.request.notAvailable
        : donor.is_eligible === false
          ? messages.request.notEligible
          : null;

  const mutation = useRespondToRequest(request.id ?? 0);
  const enRoute = useMarkEnRoute(request.id ?? 0);

  const handleRespond = (status: "accepted" | "declined") => {
    mutation.mutate(status, {
      onError: (err) => {
        if (err instanceof ApiError && err.code === "CONFLICT") {
          toast.info(messages.request.alreadyResponded);
          return;
        }
        if (err instanceof ApiError && err.code === "FORBIDDEN") {
          toast.error(err.message);
          return;
        }
        toast.error(messages.errors.genericTitle, {
          description: messages.errors.genericBody,
        });
      },
    });
  };

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col bg-card">
      <div
        role="alert"
        className={cn(
          "flex items-center gap-2 px-4 py-3 text-sm font-bold uppercase tracking-wider",
          banner,
        )}
      >
        <UrgencyIcon aria-hidden className="size-5" />
        {messages.request.urgencyLabel[urgency]}
      </div>

      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-6 px-4 py-6">
        <BackLink />

        <BloodNeededHeader bloodType={bloodType} unitsNeeded={request.units_needed} />

        <HospitalInfo
          hospitalName={request.hospital_name ?? ""}
          hospitalCity={request.hospital_city ?? ""}
          distanceKm={request.distance_km}
          createdAt={request.created_at}
        />

        {typeof request.hospital_latitude === "number" &&
          typeof request.hospital_longitude === "number" && (
            <HospitalMap
              hospitalName={request.hospital_name ?? ""}
              latitude={request.hospital_latitude}
              longitude={request.hospital_longitude}
            />
          )}

        {isClosed ? (
          <ClosedNotice />
        ) : respondedStatus === "accepted" ? (
          <AcceptedPanel
            contactName={request.contact_name}
            contactPhone={request.contact_phone}
            enRouteAt={request.my_en_route_at}
            checkedIn={Boolean(request.my_arrived_at || request.my_donated_at)}
            directionsHref={
              typeof request.hospital_latitude === "number" &&
              typeof request.hospital_longitude === "number"
                ? `https://www.google.com/maps/dir/?api=1&destination=${request.hospital_latitude},${request.hospital_longitude}`
                : null
            }
            enRoutePending={enRoute.isPending}
            onEnRoute={() =>
              enRoute.mutate(undefined, {
                onError: () => toast.error(messages.request.enRouteError),
              })
            }
          />
        ) : respondedStatus === "declined" ? (
          <DeclinedPanel />
        ) : (
          <ResponseActions
            acceptDisabled={!canAccept || mutation.isPending}
            declineDisabled={!canRespond || mutation.isPending}
            pending={mutation.isPending}
            blockedReason={acceptBlockedReason}
            onAccept={() => handleRespond("accepted")}
            onDecline={() => handleRespond("declined")}
          />
        )}
      </div>
    </div>
  );
}

function BloodNeededHeader({
  bloodType,
  unitsNeeded,
}: {
  bloodType: BloodTypeWithAny;
  unitsNeeded: number | undefined;
}) {
  return (
    <header className="flex flex-col items-center gap-3 text-center">
      {bloodType === "any" ? (
        <h1 className="page-title text-slate-900">
          {messages.request.anyBloodNeeded}
        </h1>
      ) : (
        <>
          <BloodTypeBadge type={bloodType} size="lg" className="px-5 py-2 text-xl" />
          <h1 className="page-title text-slate-900">
            {messages.request.bloodNeeded(bloodType)}
          </h1>
        </>
      )}
      {typeof unitsNeeded === "number" && unitsNeeded > 0 && (
        <p className="text-sm text-slate-600">
          {messages.request.unitsNeeded(unitsNeeded)}
        </p>
      )}
    </header>
  );
}

function HospitalInfo({
  hospitalName,
  hospitalCity,
  distanceKm,
  createdAt,
}: {
  hospitalName: string;
  hospitalCity: string;
  distanceKm: number | undefined;
  createdAt: string | undefined;
}) {
  return (
    <section className="flex flex-col gap-1 text-center">
      <p className="text-lg font-semibold text-slate-900">
        {hospitalName}
        {hospitalCity ? `, ${hospitalCity}` : ""}
      </p>
      <div className="flex items-center justify-center gap-3 text-sm text-slate-600">
        {typeof distanceKm === "number" && (
          <span className="inline-flex items-center gap-1">
            <MapPin aria-hidden className="size-4" />
            {messages.request.distanceKm(distanceKm)}
          </span>
        )}
        {createdAt && <span>{formatPostedAt(createdAt)}</span>}
      </div>
    </section>
  );
}

function ResponseActions({
  acceptDisabled,
  declineDisabled,
  pending,
  blockedReason,
  onAccept,
  onDecline,
}: {
  acceptDisabled: boolean;
  declineDisabled: boolean;
  pending: boolean;
  blockedReason: string | null;
  onAccept: () => void;
  onDecline: () => void;
}) {
  return (
    <div className="mt-auto flex flex-col gap-3">
      {blockedReason ? (
        <p className="text-center text-sm text-slate-600">{blockedReason}</p>
      ) : null}
      <Button
        type="button"
        onClick={onAccept}
        disabled={acceptDisabled}
        className="h-14 w-full bg-green-600 text-base font-semibold text-white hover:bg-green-600/90 disabled:bg-green-600/70"
      >
        {pending ? messages.request.responding : messages.request.acceptCta}
      </Button>
      <Button
        type="button"
        variant="ghost"
        onClick={onDecline}
        disabled={declineDisabled}
        className="h-11 w-full text-slate-600"
      >
        {messages.request.declineCta}
      </Button>
    </div>
  );
}

function AcceptedPanel({
  contactName,
  contactPhone,
  enRouteAt,
  checkedIn,
  directionsHref,
  enRoutePending,
  onEnRoute,
}: {
  contactName: string | null | undefined;
  contactPhone: string | null | undefined;
  enRouteAt: string | null;
  checkedIn: boolean;
  directionsHref: string | null;
  enRoutePending: boolean;
  onEnRoute: () => void;
}) {
  return (
    <div className="mt-auto flex flex-col gap-3 rounded-xl bg-green-50 p-4 ring-1 ring-green-200">
      <div className="flex items-start gap-2">
        <CheckCircle2 aria-hidden className="mt-0.5 size-5 shrink-0 text-green-600" />
        <div className="flex flex-col gap-1">
          <p className="text-sm font-semibold text-green-900">
            {messages.request.acceptedTitle}
          </p>
          <p className="text-sm text-green-800">
            {checkedIn
              ? messages.request.arrivedNote
              : enRouteAt
                ? messages.request.enRouteDone(
                    new Date(enRouteAt).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    }),
                  )
                : messages.request.acceptedBody}
          </p>
        </div>
      </div>
      {!checkedIn && !enRouteAt ? (
        <Button
          type="button"
          onClick={onEnRoute}
          disabled={enRoutePending}
          className="h-12 w-full bg-green-700 text-base font-semibold text-white hover:bg-green-700/90 disabled:bg-green-700/70"
        >
          {enRoutePending ? (
            <>
              <Loader2 aria-hidden className="mr-2 size-4 animate-spin" />
              {messages.request.enRouteSending}
            </>
          ) : (
            <>
              <Navigation aria-hidden className="mr-2 size-4" />
              {messages.request.enRouteCta}
            </>
          )}
        </Button>
      ) : null}
      {!checkedIn && directionsHref ? (
        <a
          href={directionsHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-white px-4 text-sm font-semibold text-green-800 ring-1 ring-green-300 transition-colors hover:bg-green-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700"
        >
          <MapPin aria-hidden className="size-4" />
          {messages.request.directionsCta}
        </a>
      ) : null}
      {contactName && contactPhone && (
        <a
          href={`tel:${contactPhone}`}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-green-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-green-600/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700"
        >
          <Phone aria-hidden className="size-4" />
          {messages.request.contactPost(contactName, contactPhone)}
        </a>
      )}
    </div>
  );
}

function DeclinedPanel() {
  return (
    <div className="mt-auto flex flex-col gap-3 rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200">
      <p className="text-sm font-semibold text-slate-900">
        {messages.request.declinedTitle}
      </p>
      <p className="text-sm text-slate-600">{messages.request.declinedBody}</p>
      <BackLink variant="inline" />
    </div>
  );
}

function ClosedNotice() {
  return (
    <div className="mt-auto flex flex-col gap-3 rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200">
      <p className="text-sm font-semibold text-slate-900">
        {messages.request.statusClosed}
      </p>
      <BackLink variant="inline" />
    </div>
  );
}

function BackLink({ variant = "top" }: { variant?: "top" | "inline" }) {
  return (
    <Link
      href="/dashboard"
      className={cn(
        "inline-flex items-center gap-1 text-sm font-medium text-slate-600 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500",
        variant === "top" ? "self-start" : "self-start",
      )}
    >
      <ArrowLeft aria-hidden className="size-4" />
      {messages.request.backToDashboard}
    </Link>
  );
}

function StatusScreen({ title, body }: { title: string; body: string }) {
  return (
    <div className="mx-auto flex w-full max-w-lg flex-col items-start gap-4 px-4 py-6">
      <BackLink />
      <h1 className="page-title text-slate-900">{title}</h1>
      <p className="text-sm text-slate-600">{body}</p>
    </div>
  );
}

function AlertSkeleton() {
  return (
    <div className="flex flex-col">
      <Skeleton className="h-11 w-full rounded-none" />
      <div className="mx-auto flex w-full max-w-lg flex-col gap-4 px-4 py-6">
        <Skeleton className="h-4 w-32" />
        <div className="flex flex-col items-center gap-3">
          <Skeleton className="h-10 w-20 rounded-full" />
          <Skeleton className="h-6 w-48" />
        </div>
        <Skeleton className="h-5 w-64 self-center" />
        <Skeleton className="h-44 w-full" />
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-11 w-full" />
      </div>
    </div>
  );
}

function formatPostedAt(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const diffMs = Date.now() - then;
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return messages.request.postedJustNow;
  if (mins < 60) return messages.request.postedMinutesAgo(mins);
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return messages.request.postedHoursAgo(hrs);
  const days = Math.floor(hrs / 24);
  return messages.request.postedDaysAgo(days);
}
