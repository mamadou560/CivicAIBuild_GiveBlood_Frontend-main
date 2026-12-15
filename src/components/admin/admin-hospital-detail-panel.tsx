"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { flexRender } from "@tanstack/react-table";
import {
  getCoreRowModel,
  legacyCreateColumnHelper,
  useLegacyTable,
  type LegacyColumnDef,
} from "@tanstack/react-table/legacy";

import { CreateStaffDialog } from "@/components/admin/create-staff-dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { AdminHospitalStaff } from "@/lib/api/admin";
import { useAdminAuth } from "@/lib/auth/admin-auth-context";
import { messages } from "@/lib/i18n/messages";
import {
  useAdminHospitalStaff,
  useAdminHospitals,
} from "@/lib/queries/admin";

const staffHelper = legacyCreateColumnHelper<AdminHospitalStaff>();

const staffColumns = [
  staffHelper.accessor("name", {
    header: messages.admin.hospitals.staffColName,
    cell: (info) => (
      <span className="font-medium text-slate-900">{info.getValue()}</span>
    ),
  }),
  staffHelper.accessor("email", {
    header: messages.admin.hospitals.staffColEmail,
  }),
  staffHelper.accessor("phone", {
    header: messages.admin.hospitals.staffColPhone,
    cell: (info) => (
      <span className="tabular-nums">{info.getValue() ?? "—"}</span>
    ),
  }),
  staffHelper.accessor("role", {
    header: messages.admin.hospitals.staffColRole,
    cell: (info) =>
      info.getValue() === "admin"
        ? messages.admin.hospitals.roleAdmin
        : messages.admin.hospitals.roleStaff,
  }),
  staffHelper.accessor("is_active", {
    header: messages.admin.hospitals.staffColActive,
    cell: (info) =>
      info.getValue() === false
        ? messages.admin.hospitals.activeNo
        : messages.admin.hospitals.activeYes,
  }),
] as LegacyColumnDef<AdminHospitalStaff, unknown>[];

function MetaRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5 border-b border-slate-100 py-3 last:border-b-0 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
      <dt className="text-sm text-slate-500">{label}</dt>
      <dd className="text-sm font-medium text-slate-900 sm:text-right">
        {value}
      </dd>
    </div>
  );
}

export function AdminHospitalDetailPanel({ hospitalId }: { hospitalId: number }) {
  const { canWrite } = useAdminAuth();
  const hospitalsQuery = useAdminHospitals();
  const staffQuery = useAdminHospitalStaff(hospitalId, hospitalId > 0);

  const hospital = hospitalsQuery.data?.find((h) => h.id === hospitalId);

  const staffTable = useLegacyTable({
    data: staffQuery.data ?? [],
    columns: staffColumns,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (row) => String(row.id),
  });

  if (hospitalsQuery.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (hospitalsQuery.isError) {
    return (
      <div
        role="alert"
        className="flex flex-col gap-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800 ring-1 ring-red-100"
      >
        <p>{messages.admin.hospitals.loadError}</p>
        <Button
          type="button"
          variant="outline"
          className="h-11 w-fit"
          onClick={() => void hospitalsQuery.refetch()}
        >
          {messages.admin.hospitals.retry}
        </Button>
      </div>
    );
  }

  if (!hospital) {
    return (
      <section className="flex flex-col gap-4">
        <h1 className="text-2xl font-semibold text-slate-900">
          {messages.admin.hospitals.notFoundTitle}
        </h1>
        <p className="text-sm text-slate-600">
          {messages.admin.hospitals.notFoundBody}
        </p>
        <Link
          href="/admin/hospitals"
          className="inline-flex h-11 w-fit items-center gap-2 rounded-lg border border-border bg-background px-3 text-sm font-medium hover:bg-muted"
        >
          <ArrowLeft aria-hidden className="size-4" />
          {messages.admin.hospitals.backToList}
        </Link>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <Link
          href="/admin/hospitals"
          className="inline-flex h-11 w-fit items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft aria-hidden className="size-4" />
          {messages.admin.hospitals.backToList}
        </Link>
        <header className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold text-slate-900">
            {hospital.name}
          </h1>
          <p className="text-sm text-slate-600">
            {hospital.city}
            {hospital.region ? ` · ${hospital.region}` : ""}
          </p>
        </header>
      </div>

      <section
        className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200"
        aria-labelledby="hospital-details-title"
      >
        <h2
          id="hospital-details-title"
          className="text-base font-semibold text-slate-900"
        >
          {messages.admin.hospitals.detailsTitle}
        </h2>
        <dl className="mt-2">
          <MetaRow
            label={messages.admin.hospitals.metaPhone}
            value={hospital.phone ?? "—"}
          />
          <MetaRow
            label={messages.admin.hospitals.metaHours}
            value={hospital.operating_hours ?? "—"}
          />
          <MetaRow
            label={messages.admin.hospitals.metaCoords}
            value={
              hospital.latitude != null && hospital.longitude != null
                ? `${hospital.latitude}, ${hospital.longitude}`
                : "—"
            }
          />
          <MetaRow
            label={messages.admin.hospitals.metaActive}
            value={
              hospital.is_active
                ? messages.admin.hospitals.activeYes
                : messages.admin.hospitals.activeNo
            }
          />
        </dl>
      </section>

      <section
        className="flex flex-col gap-3"
        aria-labelledby="hospital-staff-title"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2
              id="hospital-staff-title"
              className="text-base font-semibold text-slate-900"
            >
              {messages.admin.hospitals.staffTitle}
            </h2>
            <p className="text-sm text-slate-600">
              {messages.admin.hospitals.staffDescription}
            </p>
          </div>
          {canWrite ? <CreateStaffDialog hospitalId={hospitalId} /> : null}
        </div>

        {staffQuery.isError ? (
          <div
            role="alert"
            className="flex flex-col gap-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800 ring-1 ring-red-100 sm:flex-row sm:items-center sm:justify-between"
          >
            <p>{messages.admin.hospitals.staffLoadError}</p>
            <Button
              type="button"
              variant="outline"
              className="h-11"
              onClick={() => void staffQuery.refetch()}
            >
              {messages.admin.hospitals.retry}
            </Button>
          </div>
        ) : null}

        <div className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
          {staffQuery.isPending ? (
            <div className="space-y-2 p-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : staffTable.getRowModel().rows.length === 0 ? (
            <p className="px-4 py-12 text-center text-sm text-slate-500">
              {messages.admin.hospitals.staffEmpty}
            </p>
          ) : (
            <Table>
              <TableHeader>
                {staffTable.getHeaderGroups().map((headerGroup) => (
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
                {staffTable.getRowModel().rows.map((row) => (
                  <TableRow
                    key={row.id}
                    className={
                      row.original.is_active === false ? "opacity-60" : undefined
                    }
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
      </section>
    </div>
  );
}
