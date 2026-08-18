"use client";

import Link from "next/link";
import { flexRender } from "@tanstack/react-table";
import {
  getCoreRowModel,
  legacyCreateColumnHelper,
  useLegacyTable,
  type LegacyColumnDef,
} from "@tanstack/react-table/legacy";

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
import type { AdminHospitalListItem } from "@/lib/api/admin";
import { messages } from "@/lib/i18n/messages";
import { useAdminHospitals } from "@/lib/queries/admin";

const columnHelper = legacyCreateColumnHelper<AdminHospitalListItem>();

const columns = [
  columnHelper.accessor("name", {
    header: messages.admin.hospitals.colName,
    cell: (info) => (
      <span className="font-medium text-slate-900">{info.getValue()}</span>
    ),
  }),
  columnHelper.accessor("city", {
    header: messages.admin.hospitals.colCity,
  }),
  columnHelper.accessor("region", {
    header: messages.admin.hospitals.colRegion,
  }),
  columnHelper.accessor("staff_count", {
    header: messages.admin.hospitals.colStaff,
    cell: (info) => (
      <span className="tabular-nums">{info.getValue()}</span>
    ),
  }),
  columnHelper.accessor("is_active", {
    header: messages.admin.hospitals.colActive,
    cell: (info) =>
      info.getValue()
        ? messages.admin.hospitals.activeYes
        : messages.admin.hospitals.activeNo,
  }),
  columnHelper.display({
    id: "actions",
    header: messages.admin.hospitals.colActions,
      cell: ({ row }) => {
      const id = row.original.id;
      if (id == null) return null;
      return (
        <Link
          href={`/admin/hospitals/${id}`}
          className="inline-flex h-9 items-center rounded-lg border border-border bg-background px-2.5 text-sm font-medium hover:bg-muted"
        >
          {messages.admin.hospitals.view}
        </Link>
      );
    },
  }),
] as LegacyColumnDef<AdminHospitalListItem, unknown>[];

export function AdminHospitalsPanel() {
  const query = useAdminHospitals();

  const table = useLegacyTable({
    data: query.data ?? [],
    columns,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (row) => String(row.id),
  });

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold text-slate-900">
          {messages.admin.hospitals.title}
        </h1>
        <p className="text-sm text-slate-600">
          {messages.admin.hospitals.description}
        </p>
      </header>

      {query.isError ? (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800 ring-1 ring-red-100 sm:flex-row sm:items-center sm:justify-between"
        >
          <p>{messages.admin.hospitals.loadError}</p>
          <Button
            type="button"
            variant="outline"
            className="h-11"
            onClick={() => void query.refetch()}
          >
            {messages.admin.hospitals.retry}
          </Button>
        </div>
      ) : null}

      <div className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
        {query.isPending ? (
          <div className="space-y-2 p-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : table.getRowModel().rows.length === 0 ? (
          <p className="px-4 py-12 text-center text-sm text-slate-500">
            {messages.admin.hospitals.empty}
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
                  className={row.original.is_active === false ? "opacity-60" : undefined}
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
    </div>
  );
}
