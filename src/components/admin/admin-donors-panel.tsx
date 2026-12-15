"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { flexRender } from "@tanstack/react-table";
import {
  getCoreRowModel,
  legacyCreateColumnHelper,
  useLegacyTable,
  type LegacyColumnDef,
} from "@tanstack/react-table/legacy";
import { MoreHorizontal } from "lucide-react";

import { BloodTypeBadge, VerificationBadge } from "@/components/badges";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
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
import type { AdminDonor, AdminDonorListParams } from "@/lib/api/admin";
import { useAdminAuth } from "@/lib/auth/admin-auth-context";
import { BLOOD_TYPES } from "@/lib/constants/blood-types";
import { CITIES } from "@/lib/constants/cities";
import { messages } from "@/lib/i18n/messages";
import {
  useAdminDonorStatusMutation,
  useAdminDonors,
} from "@/lib/queries/admin";
import { cn } from "@/lib/utils";

const PER_PAGE = 25;
const ALL = "all";

const columnHelper = legacyCreateColumnHelper<AdminDonor>();

function parseVerified(value: string | null): boolean | undefined {
  if (value === "true") return true;
  if (value === "false") return false;
  return undefined;
}

function isEligible(donor: AdminDonor): boolean {
  if (typeof donor.is_eligible === "boolean") return donor.is_eligible;
  if (!donor.next_eligible_date) return true;
  return new Date(donor.next_eligible_date) <= new Date();
}

function formatJoined(value: string | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function buildParams(searchParams: URLSearchParams): AdminDonorListParams {
  const page = Math.max(1, Number(searchParams.get("page") ?? "1") || 1);
  const bloodType = searchParams.get("blood_type");
  const city = searchParams.get("city");
  const search = searchParams.get("search")?.trim() || undefined;
  return {
    page,
    per_page: PER_PAGE,
    search,
    blood_type:
      bloodType && BLOOD_TYPES.includes(bloodType as (typeof BLOOD_TYPES)[number])
        ? (bloodType as (typeof BLOOD_TYPES)[number])
        : undefined,
    city: city || undefined,
    is_verified: parseVerified(searchParams.get("is_verified")),
  };
}

export function AdminDonorsPanel() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { canWrite } = useAdminAuth();
  const params = useMemo(
    () => buildParams(new URLSearchParams(searchParams.toString())),
    [searchParams],
  );

  const [searchInput, setSearchInput] = useState(params.search ?? "");
  const [searchBaseline, setSearchBaseline] = useState(params.search ?? "");
  const [confirmDonor, setConfirmDonor] = useState<AdminDonor | null>(null);

  const urlSearch = params.search ?? "";
  if (urlSearch !== searchBaseline) {
    setSearchBaseline(urlSearch);
    setSearchInput(urlSearch);
  }

  const query = useAdminDonors(params);
  const statusMutation = useAdminDonorStatusMutation(params);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      const next = searchInput.trim();
      const current = params.search ?? "";
      if (next === current) return;
      updateUrl({ search: next || null, page: "1" });
    }, 300);
    return () => window.clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- debounce draft search into the URL
  }, [searchInput]);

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
    () => [
      columnHelper.accessor("name", {
        header: messages.admin.donors.colName,
        cell: (info) => (
          <div className="flex flex-col gap-1">
            <span className="font-medium text-slate-900">{info.getValue()}</span>
            {info.row.original.is_active === false ? (
              <span className="w-fit rounded-full bg-slate-200 px-2 py-0.5 text-xs font-medium text-slate-700">
                {messages.admin.donors.deactivatedBadge}
              </span>
            ) : null}
          </div>
        ),
      }),
      columnHelper.accessor("phone", {
        header: messages.admin.donors.colPhone,
        cell: (info) => (
          <span className="tabular-nums text-slate-700">{info.getValue()}</span>
        ),
      }),
      columnHelper.accessor("blood_type", {
        header: messages.admin.donors.colBloodType,
        cell: (info) =>
          info.getValue() ? (
            <BloodTypeBadge type={info.getValue()!} size="sm" />
          ) : (
            "—"
          ),
      }),
      columnHelper.accessor("city", {
        header: messages.admin.donors.colCity,
      }),
      columnHelper.accessor("is_verified", {
        header: messages.admin.donors.colVerified,
        cell: (info) => (
          <VerificationBadge verified={Boolean(info.getValue())} />
        ),
      }),
      columnHelper.display({
        id: "eligible",
        header: messages.admin.donors.colEligible,
        cell: ({ row }) =>
          isEligible(row.original)
            ? messages.admin.donors.eligibleYes
            : messages.admin.donors.eligibleNo,
      }),
      columnHelper.accessor("total_donations", {
        header: messages.admin.donors.colDonations,
        cell: (info) => info.getValue() ?? 0,
      }),
      columnHelper.accessor("created_at", {
        header: messages.admin.donors.colJoined,
        cell: (info) => formatJoined(info.getValue()),
      }),
      ...(canWrite
        ? [
            columnHelper.display({
              id: "actions",
              header: messages.admin.donors.colActions,
              cell: ({ row }) => {
                const donor = row.original;
                const active = donor.is_active !== false;
                return (
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      render={
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="h-9 w-9"
                          aria-label={messages.admin.donors.actionsLabel(
                            donor.name ?? "",
                          )}
                        />
                      }
                    >
                      <MoreHorizontal aria-hidden className="size-4" />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      {active ? (
                        <DropdownMenuItem
                          variant="destructive"
                          onClick={() => setConfirmDonor(donor)}
                        >
                          {messages.admin.donors.deactivate}
                        </DropdownMenuItem>
                      ) : (
                        <DropdownMenuItem
                          onClick={() => {
                            if (donor.id == null) return;
                            statusMutation.mutate({
                              id: donor.id,
                              is_active: true,
                            });
                          }}
                        >
                          {messages.admin.donors.reactivate}
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                );
              },
            }),
          ]
        : []),
    ],
    [statusMutation, canWrite],
  );

  const table = useLegacyTable({
    data: query.data?.donors ?? [],
    columns: columns as LegacyColumnDef<AdminDonor, unknown>[],
    getCoreRowModel: getCoreRowModel(),
    getRowId: (row) => String(row.id),
  });

  const total = query.data?.meta.total ?? 0;
  const page = params.page;
  const pageCount = Math.max(1, Math.ceil(total / PER_PAGE));

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-col gap-1">
        <h1 className="page-title text-slate-900">
          {messages.admin.donors.title}
        </h1>
        <p className="text-sm text-slate-600">
          {messages.admin.donors.description}
        </p>
      </header>

      <div className="card-accent grid grid-cols-1 gap-3 rounded-xl bg-card p-4 shadow-sm ring-1 ring-slate-200 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex flex-col gap-1.5 sm:col-span-2 lg:col-span-1">
          <Label htmlFor="admin-donor-search">
            {messages.admin.donors.searchLabel}
          </Label>
          <Input
            id="admin-donor-search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={messages.admin.donors.searchPlaceholder}
            className="h-11"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="admin-donor-blood-type">
            {messages.admin.donors.bloodTypeLabel}
          </Label>
          <Select
            value={params.blood_type ?? ALL}
            onValueChange={(v) =>
              updateUrl({ blood_type: (v as string) || ALL, page: "1" })
            }
          >
            <SelectTrigger id="admin-donor-blood-type" className="h-11 w-full">
              <SelectValue placeholder={messages.admin.donors.filterAll} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{messages.admin.donors.filterAll}</SelectItem>
              {BLOOD_TYPES.map((type) => (
                <SelectItem key={type} value={type}>
                  {type}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="admin-donor-city">
            {messages.admin.donors.cityLabel}
          </Label>
          <Select
            value={params.city ?? ALL}
            onValueChange={(v) =>
              updateUrl({ city: (v as string) || ALL, page: "1" })
            }
          >
            <SelectTrigger id="admin-donor-city" className="h-11 w-full">
              <SelectValue placeholder={messages.admin.donors.filterAll} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{messages.admin.donors.filterAll}</SelectItem>
              {CITIES.map((city) => (
                <SelectItem key={city.name} value={city.name}>
                  {city.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="admin-donor-verified">
            {messages.admin.donors.verifiedLabel}
          </Label>
          <Select
            value={
              params.is_verified === undefined
                ? ALL
                : params.is_verified
                  ? "true"
                  : "false"
            }
            onValueChange={(v) =>
              updateUrl({ is_verified: (v as string) || ALL, page: "1" })
            }
          >
            <SelectTrigger id="admin-donor-verified" className="h-11 w-full">
              <SelectValue placeholder={messages.admin.donors.filterAny} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>
                {messages.admin.donors.filterAny}
              </SelectItem>
              <SelectItem value="true">
                {messages.admin.donors.filterVerified}
              </SelectItem>
              <SelectItem value="false">
                {messages.admin.donors.filterUnverified}
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {query.isError ? (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800 ring-1 ring-red-100 sm:flex-row sm:items-center sm:justify-between"
        >
          <p>{messages.admin.donors.loadError}</p>
          <Button
            type="button"
            variant="outline"
            className="h-11"
            onClick={() => void query.refetch()}
          >
            {messages.admin.donors.retry}
          </Button>
        </div>
      ) : null}

      <div className="card-accent overflow-hidden rounded-xl bg-card shadow-sm ring-1 ring-slate-200">
        {query.isPending && !query.data ? (
          <div className="space-y-2 p-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : table.getRowModel().rows.length === 0 ? (
          <p className="px-4 py-12 text-center text-sm text-slate-500">
            {messages.admin.donors.empty}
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
                    row.original.is_active === false && "opacity-60",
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
          {messages.admin.donors.pageStatus(page, pageCount, total)}
        </p>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            className="h-11"
            disabled={page <= 1}
            onClick={() => updateUrl({ page: String(page - 1) })}
          >
            {messages.admin.donors.prev}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-11"
            disabled={page >= pageCount}
            onClick={() => updateUrl({ page: String(page + 1) })}
          >
            {messages.admin.donors.next}
          </Button>
        </div>
      </div>

      <Dialog
        open={confirmDonor != null}
        onOpenChange={(open) => {
          if (!open) setConfirmDonor(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{messages.admin.donors.deactivateTitle}</DialogTitle>
            <DialogDescription>
              {messages.admin.donors.deactivateBody(confirmDonor?.name ?? "")}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:justify-end">
            <Button
              type="button"
              variant="outline"
              className="h-11"
              onClick={() => setConfirmDonor(null)}
            >
              {messages.admin.donors.cancel}
            </Button>
            <Button
              type="button"
              variant="destructive"
              className="h-11"
              disabled={statusMutation.isPending}
              onClick={() => {
                if (confirmDonor?.id == null) return;
                statusMutation.mutate(
                  { id: confirmDonor.id, is_active: false },
                  { onSettled: () => setConfirmDonor(null) },
                );
              }}
            >
              {messages.admin.donors.deactivateConfirm}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
