"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, Loader2, Phone, RadioTower, RefreshCw } from "lucide-react";

import { UrgencyBadge, VerificationBadge } from "@/components/badges";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api/errors";
import { buildWaveBanner } from "@/lib/hospital/wave-banner";
import { messages } from "@/lib/i18n/messages";
import {
  fetchStaffBloodRequest,
  type StaffBloodRequest,
} from "@/lib/supabase/staff-requests";
import {
  fetchHospitalCoords,
  listStaffDonorResponses,
  markStaffResponseArrived,
  markStaffResponseDonated,
  summarizeResponses,
  type DonorResponseDisplayStatus,
  type StaffDonorResponse,
} from "@/lib/supabase/staff-responses";
import { cn } from "@/lib/utils";

const cardClass = "rounded-xl border border-border bg-white shadow-sm";

const secondaryActionClass =
  "h-11 border-border bg-white text-primary hover:bg-primary-subtle hover:text-primary-hover";

const REQUEST_RAIL: Record<StaffBloodRequest["urgency"], string> = {
  critical: "border-l-4 border-l-emergency",
  urgent: "border-l-4 border-l-warning",
  routine: "border-l-4 border-l-border",
};

const RESPONSE_RAIL: Record<DonorResponseDisplayStatus, string> = {
  accepted: "border-l-4 border-l-warning",
  arrived: "border-l-4 border-l-warning",
  donated: "border-l-4 border-l-success",
  declined: "border-l-4 border-l-border",
  no_response: "border-l-4 border-l-border",
};

const RESPONSE_STATUS: Record<DonorResponseDisplayStatus, string> = {
  accepted: "bg-success-light text-success",
  arrived: "bg-warning-light text-warning",
  donated: "bg-success-light text-success",
  declined: "bg-slate-100 text-muted-foreground",
  no_response: "bg-warning-light text-warning",
};

export default function HospitalRequestDetailPage() {
  const params = useParams<{ id: string }>();
  const requestId = Number(params.id);
  const queryClient = useQueryClient();
  const validId = Number.isFinite(requestId) && requestId > 0;

  const requestQuery = useQuery({
    queryKey: ["hospital", "requests", requestId],
    queryFn: () => fetchStaffBloodRequest(requestId),
    enabled: validId,
    refetchInterval: 15_000,
    refetchIntervalInBackground: false,
  });

  const hospitalId = requestQuery.data?.hospital_id;

  const coordsQuery = useQuery({
    queryKey: ["hospital", "coords", hospitalId],
    queryFn: () => fetchHospitalCoords(hospitalId!),
    enabled: Boolean(hospitalId),
    staleTime: 5 * 60_000,
  });

  const responsesQuery = useQuery({
    queryKey: [
      "hospital",
      "requests",
      requestId,
      "responses",
      coordsQuery.data?.latitude,
      coordsQuery.data?.longitude,
    ],
    queryFn: () =>
      listStaffDonorResponses(
        requestId,
        coordsQuery.data?.latitude ?? null,
        coordsQuery.data?.longitude ?? null,
      ),
    enabled: validId && Boolean(requestQuery.data) && !coordsQuery.isLoading,
    refetchInterval: 15_000,
    refetchIntervalInBackground: false,
  });

  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ["hospital", "requests", requestId],
      }),
      queryClient.invalidateQueries({
        queryKey: ["hospital", "requests", requestId, "responses"],
      }),
      queryClient.invalidateQueries({ queryKey: ["hospital", "requests"] }),
    ]);
  };

  const arrivedMutation = useMutation({
    mutationFn: markStaffResponseArrived,
    onSuccess: async () => {
      toast.success(messages.hospital.requests.arrivalSuccess);
      await invalidate();
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === "CONFLICT") {
        toast.error(messages.hospital.requests.conflictToast);
        void invalidate();
        return;
      }
      toast.error(messages.hospital.requests.actionError, {
        description:
          error instanceof Error ? error.message : messages.errors.genericBody,
      });
    },
  });

  const donatedMutation = useMutation({
    mutationFn: markStaffResponseDonated,
    onSuccess: async () => {
      toast.success(messages.hospital.requests.donationSuccess);
      await invalidate();
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === "CONFLICT") {
        toast.error(messages.hospital.requests.conflictToast);
        void invalidate();
        return;
      }
      toast.error(messages.hospital.requests.actionError, {
        description:
          error instanceof Error ? error.message : messages.errors.genericBody,
      });
    },
  });

  if (!validId) {
    return (
      <DetailMessage
        title={messages.hospital.requests.detailNotFound}
        body={messages.hospital.requests.detailDescription}
      />
    );
  }

  if (requestQuery.isLoading) {
    return (
      <div className="flex w-full min-w-0 flex-col gap-6">
        <Skeleton className="h-11 w-48" />
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-56 w-full rounded-xl" />
        <Skeleton className="h-40 w-full rounded-xl" />
      </div>
    );
  }

  if (requestQuery.isError) {
    return (
      <DetailMessage
        title={messages.hospital.requests.detailLoadError}
        body={
          requestQuery.error instanceof Error
            ? requestQuery.error.message
            : messages.errors.genericBody
        }
      />
    );
  }

  const request = requestQuery.data;
  if (!request) {
    return (
      <DetailMessage
        title={messages.hospital.requests.detailNotFound}
        body={messages.hospital.requests.detailDescription}
      />
    );
  }

  const wave = buildWaveBanner({
    urgency: request.urgency,
    currentWave: request.current_wave,
    wave1SentAt: request.wave_1_sent_at,
    wave2SentAt: request.wave_2_sent_at,
    wave3SentAt: request.wave_3_sent_at,
  });

  const responses = responsesQuery.data ?? [];
  const stats = summarizeResponses(responses);
  const busyId =
    arrivedMutation.isPending
      ? arrivedMutation.variables
      : donatedMutation.isPending
        ? donatedMutation.variables
        : null;

  const bloodLabel =
    request.blood_type === "any"
      ? messages.hospital.requests.anyType
      : request.blood_type;

  return (
    <section className="flex w-full min-w-0 flex-col gap-6">
      <header className="flex min-w-0 flex-col gap-3">
        <Link
          href="/hospital/requests"
          className={cn(
            buttonVariants({ variant: "outline" }),
            secondaryActionClass,
            "w-fit gap-2",
          )}
        >
          <ArrowLeft aria-hidden className="size-4" />
          {messages.hospital.requests.backToList}
        </Link>
        <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold text-foreground">
              {messages.hospital.requests.detailTitle}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              <span className="font-semibold text-foreground">{bloodLabel}</span>
              <span aria-hidden className="px-1.5">
                ·
              </span>
              {messages.hospital.dashboard.unitsShort(
                request.units_fulfilled,
                request.units_needed,
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <UrgencyBadge urgency={request.urgency} />
            <RequestStatusPill status={request.status} />
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-3">
        <article
          className={cn(
            cardClass,
            REQUEST_RAIL[request.urgency],
            "min-w-0 p-4 sm:p-6 lg:col-span-2",
          )}
        >
          <dl className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            <Fact label={messages.hospital.requests.colBloodType}>
              <span className="text-2xl font-bold tracking-tight text-foreground">
                {bloodLabel}
              </span>
            </Fact>
            <Fact label={messages.hospital.requests.colUnits}>
              <span className="text-2xl font-bold tabular-nums text-foreground">
                {request.units_fulfilled}
                <span className="text-base font-semibold text-muted-foreground">
                  /{request.units_needed}
                </span>
              </span>
              <span className="mt-0.5 block text-xs font-medium text-muted-foreground">
                {messages.hospital.requests.unitsProgress(
                  request.units_fulfilled,
                  request.units_needed,
                )}
              </span>
            </Fact>
            <Fact label={messages.hospital.requests.urgencyLabel}>
              <UrgencyBadge urgency={request.urgency} size="sm" />
            </Fact>
            <Fact label={messages.hospital.requests.colStatus}>
              <RequestStatusPill status={request.status} />
            </Fact>
          </dl>

          <dl className="mt-5 grid grid-cols-1 gap-4 border-t border-border pt-4 sm:grid-cols-2 xl:grid-cols-3">
            <Fact label={messages.hospital.requests.colPosted}>
              {new Date(request.created_at).toLocaleString()}
            </Fact>
            <Fact label="Expires">
              {new Date(request.expires_at).toLocaleString()}
            </Fact>
            <Fact label="Wave">
              {messages.hospital.requests.waveStatus(request.current_wave)}
            </Fact>
          </dl>

          <div className="mt-4 flex gap-3 rounded-lg border border-border bg-slate-50 px-3 py-3">
            <RadioTower
              aria-hidden
              className="mt-0.5 size-5 shrink-0 text-muted-foreground"
            />
            <div className="min-w-0 text-sm">
              <p className="font-semibold text-foreground">{wave.currentLabel}</p>
              <p className="mt-0.5 text-muted-foreground">
                {wave.nextLabel && wave.nextInMinutes != null
                  ? messages.hospital.requests.waveBannerNext(
                      wave.nextLabel,
                      wave.nextInMinutes,
                    )
                  : messages.hospital.requests.waveBannerComplete}
              </p>
            </div>
          </div>

          <div className="mt-4 border-t border-border pt-4">
            <p className="text-xs font-medium text-muted-foreground">
              {messages.hospital.requests.colResponses}
            </p>
            {responsesQuery.isLoading ? (
              <Skeleton className="mt-2 h-7 w-56" />
            ) : responsesQuery.isSuccess ? (
              <ul className="mt-2 flex flex-wrap gap-2">
                <StatChip tone="success">
                  {messages.hospital.requests.statsAvailable(stats.available)}
                </StatChip>
                <StatChip tone="warning">
                  {messages.hospital.requests.statsArrived(stats.arrived)}
                </StatChip>
                <StatChip tone="success">
                  {messages.hospital.requests.statsDonated(stats.donated)}
                </StatChip>
                <StatChip tone="neutral">
                  {messages.hospital.requests.statsDeclined(stats.declined)}
                </StatChip>
                <StatChip tone="warning">
                  {messages.hospital.requests.statsNoResponse(stats.noResponse)}
                </StatChip>
              </ul>
            ) : null}
          </div>
        </article>

        <div
          className={cn(
            "flex min-w-0 flex-col gap-4",
            request.patient_notes && "sm:grid sm:grid-cols-2 lg:flex",
          )}
        >
          <section
            className={cn(
              cardClass,
              "min-w-0 p-4",
              !request.patient_notes && "lg:flex-1",
            )}
          >
            <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Phone aria-hidden className="size-4 text-muted-foreground" />
              Contact
            </h2>
            <dl className="mt-3 flex flex-col gap-3">
              <Fact label={messages.hospital.requests.contactNameLabel}>
                {request.contact_name}
              </Fact>
              <Fact label={messages.hospital.requests.contactPhoneLabel}>
                <span className="break-all">{request.contact_phone}</span>
              </Fact>
            </dl>
          </section>

          {request.patient_notes ? (
            <section className="min-w-0 rounded-xl border border-dashed border-border bg-slate-50 p-4">
              <h2 className="text-sm font-semibold text-foreground">
                {messages.hospital.requests.notesLabel}
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                {messages.hospital.requests.notesHint}
              </p>
              <p className="mt-3 text-sm break-words whitespace-pre-wrap text-foreground">
                {request.patient_notes}
              </p>
            </section>
          ) : null}
        </div>
      </div>

      <section className="flex min-w-0 flex-col gap-3">
        <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold text-foreground">
                {messages.hospital.requests.responsesTitle}
              </h2>
              {responsesQuery.isSuccess ? (
                <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-slate-100 px-2 text-sm font-semibold tabular-nums text-foreground">
                  {responses.length}
                </span>
              ) : null}
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              {messages.hospital.requests.matchedHint}
            </p>
          </div>
        </div>

        {responsesQuery.isLoading ? (
          <div className="flex flex-col gap-3">
            <Skeleton className="h-24 w-full rounded-xl" />
            <Skeleton className="h-24 w-full rounded-xl" />
          </div>
        ) : responsesQuery.isError ? (
          <div className={cn(cardClass, "flex flex-col items-start gap-3 p-4 sm:p-6")}>
            <p className="text-sm text-muted-foreground">
              {messages.hospital.requests.responsesLoadError}
            </p>
            <Button
              type="button"
              variant="outline"
              className={secondaryActionClass}
              onClick={() => void responsesQuery.refetch()}
            >
              <RefreshCw aria-hidden className="mr-2 size-4" />
              {messages.hospital.requests.listRetry}
            </Button>
          </div>
        ) : responses.length === 0 ? (
          <p className={cn(cardClass, "px-4 py-8 text-center text-sm text-muted-foreground")}>
            {messages.hospital.requests.responsesEmpty}
          </p>
        ) : (
          <ul className="flex min-w-0 flex-col gap-3">
            {responses.map((row) => (
              <ResponseCard
                key={row.id}
                row={row}
                busy={busyId === row.id}
                onArrive={() => arrivedMutation.mutate(row.id)}
                onDonate={() => donatedMutation.mutate(row.id)}
              />
            ))}
          </ul>
        )}
      </section>
    </section>
  );
}

function ResponseCard({
  row,
  busy,
  onArrive,
  onDonate,
}: {
  row: StaffDonorResponse;
  busy: boolean;
  onArrive: () => void;
  onDonate: () => void;
}) {
  const bloodLabel =
    row.donor_blood_type === "unknown" ? "?" : row.donor_blood_type;

  return (
    <li
      className={cn(
        cardClass,
        RESPONSE_RAIL[row.display_status],
        "flex min-w-0 flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between",
      )}
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold tabular-nums text-muted-foreground">
            #{row.rank}
          </span>
          <span className="text-sm font-semibold break-words text-foreground">
            {row.donor_name}
          </span>
          <ResponseStatusPill status={row.display_status} />
        </div>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
          <span className="font-semibold text-foreground">{bloodLabel}</span>
          <span aria-hidden>·</span>
          <VerificationBadge verified={row.donor_is_verified} />
          <span aria-hidden>·</span>
          <span>
            {messages.hospital.requests.colDistance}{" "}
            {row.distance_km != null
              ? messages.hospital.requests.distanceKm(row.distance_km)
              : "—"}
          </span>
          <span aria-hidden>·</span>
          <span className="tabular-nums">
            {messages.hospital.requests.colEta}{" "}
            {row.eta_minutes != null
              ? messages.hospital.requests.etaMinutes(row.eta_minutes)
              : "—"}
          </span>
        </p>
      </div>
      <div className="shrink-0 sm:w-auto">
        <ResponseAction
          status={row.display_status}
          busy={busy}
          onArrive={onArrive}
          onDonate={onDonate}
        />
      </div>
    </li>
  );
}

function ResponseAction({
  status,
  busy,
  onArrive,
  onDonate,
}: {
  status: DonorResponseDisplayStatus;
  busy: boolean;
  onArrive: () => void;
  onDonate: () => void;
}) {
  if (status === "accepted") {
    return (
      <Button
        type="button"
        variant="outline"
        className={cn(secondaryActionClass, "w-full sm:w-auto")}
        disabled={busy}
        onClick={onArrive}
      >
        {busy ? (
          <Loader2 aria-hidden className="size-4 animate-spin" />
        ) : (
          messages.hospital.requests.confirmArrival
        )}
      </Button>
    );
  }

  if (status === "arrived") {
    return (
      <Button
        type="button"
        className="h-11 w-full sm:w-auto"
        disabled={busy}
        onClick={onDonate}
      >
        {busy ? (
          <Loader2 aria-hidden className="size-4 animate-spin" />
        ) : (
          messages.hospital.requests.confirmDonation
        )}
      </Button>
    );
  }

  if (status === "donated") {
    return (
      <span className="inline-flex h-11 items-center text-sm font-medium text-success">
        {messages.hospital.requests.completedLabel}
      </span>
    );
  }

  return null;
}

function RequestStatusPill({ status }: { status: StaffBloodRequest["status"] }) {
  const tone =
    status === "fulfilled" || status === "partially_fulfilled"
      ? "bg-success-light text-success"
      : status === "open"
        ? "bg-warning-light text-warning"
        : "bg-slate-100 text-muted-foreground";

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold",
        tone,
      )}
    >
      {messages.hospital.requests.statusLabel[status]}
    </span>
  );
}

function ResponseStatusPill({ status }: { status: DonorResponseDisplayStatus }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold",
        RESPONSE_STATUS[status],
      )}
    >
      {messages.hospital.requests.responseStatus[status]}
    </span>
  );
}

function StatChip({
  tone,
  children,
}: {
  tone: "success" | "warning" | "neutral";
  children: ReactNode;
}) {
  const toneClass =
    tone === "success"
      ? "bg-success-light text-success"
      : tone === "warning"
        ? "bg-warning-light text-warning"
        : "bg-slate-100 text-muted-foreground";

  return (
    <li
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold",
        toneClass,
      )}
    >
      {children}
    </li>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-sm font-semibold break-words text-foreground">
        {children}
      </dd>
    </div>
  );
}

function DetailMessage({ title, body }: { title: string; body: string }) {
  return (
    <section className="flex w-full min-w-0 flex-col gap-4">
      <h1 className="text-2xl font-semibold text-foreground">{title}</h1>
      <p className="text-sm text-muted-foreground">{body}</p>
      <Link
        href="/hospital/requests"
        className={cn(
          buttonVariants({ variant: "outline" }),
          secondaryActionClass,
          "w-fit gap-2",
        )}
      >
        <ArrowLeft aria-hidden className="size-4" />
        {messages.hospital.requests.backToList}
      </Link>
    </section>
  );
}
