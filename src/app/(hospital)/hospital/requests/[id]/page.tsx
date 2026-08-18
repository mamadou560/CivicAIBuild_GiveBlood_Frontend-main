"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, Loader2, RadioTower, RefreshCw } from "lucide-react";

import {
  BloodTypeBadge,
  RequestStatusBadge,
  ResponseStatusBadge,
  UrgencyBadge,
  VerificationBadge,
} from "@/components/badges";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ApiError } from "@/lib/api/errors";
import { buildWaveBanner } from "@/lib/hospital/wave-banner";
import { messages } from "@/lib/i18n/messages";
import { fetchStaffBloodRequest } from "@/lib/supabase/staff-requests";
import {
  fetchHospitalCoords,
  listStaffDonorResponses,
  markStaffResponseArrived,
  markStaffResponseDonated,
  summarizeResponses,
  type StaffDonorResponse,
} from "@/lib/supabase/staff-responses";
import { cn } from "@/lib/utils";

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
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-40 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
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

  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-2">
          <Link
            href="/hospital/requests"
            className="inline-flex h-11 w-fit items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft aria-hidden className="size-4" />
            {messages.hospital.requests.backToList}
          </Link>
          <h1 className="text-2xl font-semibold text-slate-900">
            {messages.hospital.requests.detailTitle}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <UrgencyBadge urgency={request.urgency} />
          <RequestStatusBadge status={request.status} />
        </div>
      </div>

      <div
        role="status"
        className="flex gap-3 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sky-900"
      >
        <RadioTower aria-hidden className="mt-0.5 size-5 shrink-0 text-sky-600" />
        <div className="min-w-0 text-sm">
          <p className="font-semibold">{wave.currentLabel}</p>
          <p className="mt-0.5 text-sky-800">
            {wave.nextLabel && wave.nextInMinutes != null
              ? messages.hospital.requests.waveBannerNext(
                  wave.nextLabel,
                  wave.nextInMinutes,
                )
              : messages.hospital.requests.waveBannerComplete}
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 md:p-6">
        <dl className="grid gap-4 sm:grid-cols-2">
          <Meta
            label="Blood type"
            value={
              request.blood_type === "any" ? (
                <span className="text-sm font-semibold text-slate-900">
                  {messages.hospital.requests.anyType}
                </span>
              ) : (
                <BloodTypeBadge type={request.blood_type} />
              )
            }
          />
          <Meta
            label="Units"
            value={messages.hospital.requests.unitsProgress(
              request.units_fulfilled,
              request.units_needed,
            )}
          />
          <Meta
            label="Wave"
            value={messages.hospital.requests.waveStatus(request.current_wave)}
          />
          <Meta
            label="Expires"
            value={new Date(request.expires_at).toLocaleString()}
          />
          <Meta
            label="Contact"
            value={
              <>
                {request.contact_name}
                <span className="block text-slate-600">
                  {request.contact_phone}
                </span>
              </>
            }
          />
          <Meta
            label="Posted"
            value={new Date(request.created_at).toLocaleString()}
          />
          {request.patient_notes ? (
            <div className="sm:col-span-2">
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                {messages.hospital.requests.notesLabel}
              </dt>
              <dd className="mt-1 text-sm text-slate-700">
                {request.patient_notes}
              </dd>
            </div>
          ) : null}
        </dl>
      </div>

      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-lg font-semibold text-slate-900">
            {messages.hospital.requests.responsesTitle}
          </h2>
          <p className="text-sm text-slate-600">
            {messages.hospital.requests.statsAvailable(stats.available)}
            {" · "}
            {messages.hospital.requests.statsArrived(stats.arrived)}
            {" · "}
            {messages.hospital.requests.statsDonated(stats.donated)}
            {" · "}
            {messages.hospital.requests.statsDeclined(stats.declined)}
            {" · "}
            {messages.hospital.requests.statsNoResponse(stats.noResponse)}
          </p>
        </div>

        {responsesQuery.isLoading ? (
          <Skeleton className="h-48 w-full rounded-xl" />
        ) : responsesQuery.isError ? (
          <div className="flex flex-col items-start gap-3 rounded-xl bg-white p-6 ring-1 ring-slate-200">
            <p className="text-sm text-slate-700">
              {messages.hospital.requests.responsesLoadError}
            </p>
            <Button
              type="button"
              variant="outline"
              className="h-11"
              onClick={() => void responsesQuery.refetch()}
            >
              <RefreshCw aria-hidden className="mr-2 size-4" />
              {messages.hospital.requests.listRetry}
            </Button>
          </div>
        ) : responses.length === 0 ? (
          <p className="rounded-xl bg-white px-4 py-8 text-center text-sm text-slate-600 ring-1 ring-slate-200">
            {messages.hospital.requests.responsesEmpty}
          </p>
        ) : (
          <div className="overflow-hidden rounded-xl bg-white ring-1 ring-slate-200">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>{messages.hospital.requests.colDonor}</TableHead>
                  <TableHead>
                    {messages.hospital.requests.colBloodType}
                  </TableHead>
                  <TableHead>
                    {messages.hospital.requests.colVerified}
                  </TableHead>
                  <TableHead>
                    {messages.hospital.requests.colDistance}
                  </TableHead>
                  <TableHead>
                    {messages.hospital.requests.colResponseStatus}
                  </TableHead>
                  <TableHead>{messages.hospital.requests.colEta}</TableHead>
                  <TableHead className="text-right">
                    {messages.hospital.requests.colActions}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {responses.map((row) => (
                  <ResponseRow
                    key={row.id}
                    row={row}
                    busy={busyId === row.id}
                    onArrive={() => arrivedMutation.mutate(row.id)}
                    onDonate={() => donatedMutation.mutate(row.id)}
                  />
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </section>
  );
}

function ResponseRow({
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
  return (
    <TableRow>
      <TableCell className="font-medium text-slate-900">
        {row.donor_name}
      </TableCell>
      <TableCell>
        {row.donor_blood_type === "unknown" ? (
          <span className="text-sm text-slate-700">?</span>
        ) : (
          <BloodTypeBadge type={row.donor_blood_type} size="sm" />
        )}
      </TableCell>
      <TableCell>
        <VerificationBadge verified={row.donor_is_verified} />
      </TableCell>
      <TableCell className="tabular-nums text-slate-700">
        {row.distance_km != null
          ? messages.hospital.requests.distanceKm(row.distance_km)
          : "—"}
      </TableCell>
      <TableCell>
        <ResponseStatusBadge status={row.display_status} />
      </TableCell>
      <TableCell className="tabular-nums text-slate-700">
        {row.eta_minutes != null
          ? messages.hospital.requests.etaMinutes(row.eta_minutes)
          : "—"}
      </TableCell>
      <TableCell className="text-right">
        {row.display_status === "accepted" ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-11"
            disabled={busy}
            onClick={onArrive}
          >
            {busy ? (
              <Loader2 aria-hidden className="size-4 animate-spin" />
            ) : (
              messages.hospital.requests.confirmArrival
            )}
          </Button>
        ) : row.display_status === "arrived" ? (
          <Button
            type="button"
            size="sm"
            className="h-11"
            disabled={busy}
            onClick={onDonate}
          >
            {busy ? (
              <Loader2 aria-hidden className="size-4 animate-spin" />
            ) : (
              messages.hospital.requests.confirmDonation
            )}
          </Button>
        ) : row.display_status === "donated" ? (
          <span className="text-sm font-medium text-slate-600">
            {messages.hospital.requests.completedLabel}
          </span>
        ) : (
          <span className="text-sm text-slate-400">—</span>
        )}
      </TableCell>
    </TableRow>
  );
}

function Meta({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
        {label}
      </dt>
      <dd className="mt-1 text-sm font-semibold text-slate-900">{value}</dd>
    </div>
  );
}

function DetailMessage({ title, body }: { title: string; body: string }) {
  return (
    <section className="mx-auto flex w-full max-w-4xl flex-col gap-4">
      <h1 className="text-2xl font-semibold text-slate-900">{title}</h1>
      <p className="text-sm text-slate-600">{body}</p>
      <Link
        href="/hospital/requests"
        className={cn(buttonVariants({ variant: "outline" }), "h-11 w-fit")}
      >
        {messages.hospital.requests.backToList}
      </Link>
    </section>
  );
}
