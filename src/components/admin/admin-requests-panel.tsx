"use client";

import { useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { flexRender } from "@tanstack/react-table";
import {
  getCoreRowModel,
  legacyCreateColumnHelper,
  useLegacyTable,
  type LegacyColumnDef,
} from "@tanstack/react-table/legacy";

import {
  BloodTypeBadge,
  RequestStatusBadge,
  UrgencyBadge,
} from "@/components/badges";
import type { BloodRequestStatus } from "@/components/badges/request-status-badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type {
  AdminBloodRequest,
  AdminRequestListParams,
  Urgency,
} from "@/lib/api/admin";
import { useAdminAuth } from "@/lib/auth/admin-auth-context";
import { messages } from "@/lib/i18n/messages";
import {
  useAdminHospitalDirectory,
  useAdminRequests,
  useCancelAdminRequest,
} from "@/lib/queries/admin";
import { cn } from "@/lib/utils";

const PER_PAGE = 25;
const ALL = "all";

const STATUS_OPTIONS: BloodRequestStatus[] = [
  "open",
  "partially_fulfilled",
  "fulfilled",
  "expired",
  "cancelled",
];

// Requests still collecting donors (alert waves may still go out).
const CANCELLABLE_STATUSES: ReadonlySet<string> = new Set<BloodRequestStatus>([
  "open",
  "partially_fulfilled",
]);

const URGENCY_OPTIONS: Urgency[] = ["critical", "urgent", "routine"];

const columnHelper = legacyCreateColumnHelper<AdminBloodRequest>();

function formatPosted(value: string | undefined): string {
  if (!value) return "—";
  const then = new Date(value).getTime();
  if (Number.isNaN(then)) return "—";
  const minutes = Math.max(0, Math.floor((Date.now() - then) / 60_000));
  if (minutes < 60) return messages.request.postedMinutesAgo(minutes);
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return messages.request.postedHoursAgo(hours);
  const days = Math.floor(hours / 24);
  return messages.request.postedDaysAgo(days);
}

function buildParams(searchParams: URLSearchParams): {
  list: AdminRequestListParams;
  urgency: Urgency | undefined;
} {
  const page = Math.max(1, Number(searchParams.get("page") ?? "1") || 1);
  const status = searchParams.get("status");
  const hospitalId = searchParams.get("hospital_id");
  const urgency = searchParams.get("urgency");

  return {
    list: {
      page,
      per_page: PER_PAGE,
      status: STATUS_OPTIONS.includes(status as BloodRequestStatus)
        ? (status as BloodRequestStatus)
        : undefined,
      hospital_id: hospitalId ? Number(hospitalId) : undefined,
    },
    // Client-side only — OpenAPI has no urgency query param yet.
    urgency: URGENCY_OPTIONS.includes(urgency as Urgency)
      ? (urgency as Urgency)
      : undefined,
  };
}

export function AdminRequestsPanel() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { canWrite } = useAdminAuth();
  const parsed = useMemo(
    () => buildParams(new URLSearchParams(searchParams.toString())),
    [searchParams],
  );

  const [confirmRequest, setConfirmRequest] = useState<AdminBloodRequest | null>(
    null,
  );

  const hospitalsQuery = useAdminHospitalDirectory();
  const query = useAdminRequests(parsed.list);
  const cancelMutation = useCancelAdminRequest(parsed.list);

  const rows = useMemo(() => {
    const data = query.data?.requests ?? [];
    if (!parsed.urgency) return data;
    return data.filter((row) => row.urgency === parsed.urgency);
  }, [query.data?.requests, parsed.urgency]);

  function updateUrl(patch: Record<string, string | null>) {
    const next = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(patch)) {
      if (value === null || value === "" || value === ALL) next.delete(key);
      else next.set(key, value);
    }
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname);
  }

  const columns = useMemo(
    () =>
      [
        columnHelper.accessor("id", {
          header: messages.admin.requests.colId,
          cell: (info) => (
            <span className="tabular-nums text-slate-700">#{info.getValue()}</span>
          ),
        }),
        columnHelper.display({
          id: "hospital",
          header: messages.admin.requests.colHospital,
          cell: ({ row }) =>
            row.original.hospital?.name ??
            messages.admin.requests.hospitalFallback(row.original.hospital_id),
        }),
        columnHelper.accessor("blood_type", {
          header: messages.admin.requests.colBloodType,
          cell: (info) =>
            info.getValue() ? (
              <BloodTypeBadge type={info.getValue()!} size="sm" />
            ) : (
              "—"
            ),
        }),
        columnHelper.display({
          id: "units",
          header: messages.admin.requests.colUnits,
          cell: ({ row }) =>
            messages.admin.requests.unitsProgress(
              row.original.units_fulfilled ?? 0,
              row.original.units_needed ?? 0,
            ),
        }),
        columnHelper.accessor("urgency", {
          header: messages.admin.requests.colUrgency,
          cell: (info) =>
            info.getValue() ? (
              <UrgencyBadge urgency={info.getValue()!} size="sm" />
            ) : (
              "—"
            ),
        }),
        columnHelper.accessor("status", {
          header: messages.admin.requests.colStatus,
          cell: (info) =>
            info.getValue() ? (
              <RequestStatusBadge status={info.getValue()!} />
            ) : (
              "—"
            ),
        }),
        columnHelper.accessor("current_wave", {
          header: messages.admin.requests.colWave,
          cell: (info) =>
            messages.admin.requests.waveLabel(info.getValue() ?? 1),
        }),
        columnHelper.accessor("created_at", {
          header: messages.admin.requests.colPosted,
          cell: (info) => formatPosted(info.getValue()),
        }),
        ...(canWrite
          ? [
              columnHelper.display({
                id: "actions",
                header: messages.admin.requests.colActions,
                cell: ({ row }) => {
                  if (!CANCELLABLE_STATUSES.has(row.original.status ?? "")) {
                    return (
                      <span className="text-muted-foreground" aria-hidden>
                        —
                      </span>
                    );
                  }
                  return (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-9"
                      disabled={cancelMutation.isPending}
                      onClick={() => setConfirmRequest(row.original)}
                    >
                      {messages.admin.requests.cancel}
                    </Button>
                  );
                },
              }),
            ]
          : []),
      ] as LegacyColumnDef<AdminBloodRequest, unknown>[],
    [cancelMutation.isPending, canWrite],
  );

  const table = useLegacyTable({
    data: rows,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (row) => String(row.id),
  });

  const total = query.data?.meta.total ?? 0;
  const page = parsed.list.page;
  const pageCount = Math.max(1, Math.ceil(total / PER_PAGE));

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-col gap-1">
        <h1 className="page-title text-slate-900">
          {messages.admin.requests.title}
        </h1>
        <p className="text-sm text-slate-600">
          {messages.admin.requests.description}
        </p>
      </header>

      <div className="grid grid-cols-1 gap-3 rounded-xl bg-card p-4 shadow-sm ring-1 ring-slate-200 sm:grid-cols-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="admin-request-hospital">
            {messages.admin.requests.hospitalLabel}
          </Label>
          <Select
            value={
              parsed.list.hospital_id != null
                ? String(parsed.list.hospital_id)
                : ALL
            }
            onValueChange={(v) =>
              updateUrl({ hospital_id: (v as string) || ALL, page: "1" })
            }
          >
            <SelectTrigger id="admin-request-hospital" className="h-11 w-full">
              <SelectValue placeholder={messages.admin.requests.filterAll} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>
                {messages.admin.requests.filterAll}
              </SelectItem>
              {(hospitalsQuery.data ?? []).map((hospital) =>
                hospital.id != null ? (
                  <SelectItem key={hospital.id} value={String(hospital.id)}>
                    {hospital.name}
                  </SelectItem>
                ) : null,
              )}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="admin-request-status">
            {messages.admin.requests.statusLabel}
          </Label>
          <Select
            value={parsed.list.status ?? ALL}
            onValueChange={(v) =>
              updateUrl({ status: (v as string) || ALL, page: "1" })
            }
          >
            <SelectTrigger id="admin-request-status" className="h-11 w-full">
              <SelectValue placeholder={messages.admin.requests.filterAll} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>
                {messages.admin.requests.filterAll}
              </SelectItem>
              {STATUS_OPTIONS.map((status) => (
                <SelectItem key={status} value={status}>
                  {messages.hospital.requests.statusLabel[status]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="admin-request-urgency">
            {messages.admin.requests.urgencyLabel}
          </Label>
          <Select
            value={parsed.urgency ?? ALL}
            onValueChange={(v) =>
              updateUrl({ urgency: (v as string) || ALL, page: "1" })
            }
          >
            <SelectTrigger id="admin-request-urgency" className="h-11 w-full">
              <SelectValue placeholder={messages.admin.requests.filterAll} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>
                {messages.admin.requests.filterAll}
              </SelectItem>
              {URGENCY_OPTIONS.map((urgency) => (
                <SelectItem key={urgency} value={urgency}>
                  {messages.request.urgencyLabel[urgency]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {query.isError ? (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800 ring-1 ring-red-100 sm:flex-row sm:items-center sm:justify-between"
        >
          <p>{messages.admin.requests.loadError}</p>
          <Button
            type="button"
            variant="outline"
            className="h-11"
            onClick={() => void query.refetch()}
          >
            {messages.admin.requests.retry}
          </Button>
        </div>
      ) : null}

      <div className="overflow-hidden rounded-xl bg-card shadow-sm ring-1 ring-slate-200">
        {query.isPending && !query.data ? (
          <div className="space-y-2 p-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : table.getRowModel().rows.length === 0 ? (
          <p className="px-4 py-12 text-center text-sm text-slate-500">
            {messages.admin.requests.empty}
          </p>
        ) : (
          <Table>
            <TableHeader>
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow key={headerGroup.id}>
                  {headerGroup.headers.map((header) => (
                    <TableHead key={header.id} scope="col">
                      {header.isPlaceholder
                        ? null
                        : flexRender(
                            header.column.columnDef.header,
                            header.getContext(),
                          )}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  className={cn(
                    row.original.status === "cancelled" && "opacity-60",
                  )}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext(),
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-slate-600">
          {messages.admin.requests.pageStatus(page, pageCount, total)}
        </p>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            className="h-11"
            disabled={page <= 1}
            onClick={() => updateUrl({ page: String(page - 1) })}
          >
            {messages.admin.requests.prev}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-11"
            disabled={page >= pageCount}
            onClick={() => updateUrl({ page: String(page + 1) })}
          >
            {messages.admin.requests.next}
          </Button>
        </div>
      </div>

      <Dialog
        open={confirmRequest != null}
        onOpenChange={(open) => {
          if (!open) setConfirmRequest(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{messages.admin.requests.cancelTitle}</DialogTitle>
            <DialogDescription>
              {messages.admin.requests.cancelBody(
                confirmRequest?.id ?? 0,
                confirmRequest?.hospital?.name ??
                  messages.admin.requests.hospitalFallback(
                    confirmRequest?.hospital_id,
                  ),
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:justify-end">
            <Button
              type="button"
              variant="outline"
              className="h-11"
              onClick={() => setConfirmRequest(null)}
            >
              {messages.admin.requests.cancelDismiss}
            </Button>
            <Button
              type="button"
              variant="destructive"
              className="h-11"
              disabled={cancelMutation.isPending}
              onClick={() => {
                if (confirmRequest?.id == null) return;
                cancelMutation.mutate(confirmRequest.id, {
                  onSettled: () => setConfirmRequest(null),
                });
              }}
            >
              {messages.admin.requests.cancelConfirm}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
