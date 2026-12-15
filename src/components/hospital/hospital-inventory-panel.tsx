"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, Pencil, RefreshCw, Save, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useStaffAuth } from "@/lib/auth/staff-auth-context";
import type { BloodType } from "@/lib/constants/blood-types";
import { messages } from "@/lib/i18n/messages";
import {
  inventoryStatus,
  listStaffInventory,
  upsertStaffInventory,
  type InventoryStatus,
  type StaffInventoryItem,
} from "@/lib/supabase/staff-inventory";
import { cn } from "@/lib/utils";

const cardClass = "rounded-xl border border-border bg-white shadow-sm";

const secondaryActionClass =
  "h-11 border-border bg-white text-primary hover:bg-primary-subtle hover:text-primary-hover";

const STOCK_RAIL: Record<InventoryStatus, string> = {
  ok: "border-l-success",
  low: "border-l-warning",
  critical: "border-l-emergency",
  empty: "border-l-border",
};

const STOCK_TEXT: Record<InventoryStatus, string> = {
  ok: "text-success",
  low: "text-warning",
  critical: "text-emergency",
  empty: "text-muted-foreground",
};

export function HospitalInventoryPanel() {
  const { staff } = useStaffAuth();
  const hospitalId = staff?.hospital_id;
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["hospital", "inventory", hospitalId],
    queryFn: () => listStaffInventory(hospitalId!),
    enabled: Boolean(hospitalId),
  });

  const [editing, setEditing] = React.useState<Set<BloodType>>(new Set());
  const [drafts, setDrafts] = React.useState<Partial<Record<BloodType, string>>>(
    {},
  );
  const [rowErrors, setRowErrors] = React.useState<
    Partial<Record<BloodType, string>>
  >({});

  const startEdit = (items: StaffInventoryItem[], types?: BloodType[]) => {
    const nextEditing = new Set(editing);
    const nextDrafts = { ...drafts };
    const targets = types ?? items.map((i) => i.blood_type);
    for (const type of targets) {
      const item = items.find((i) => i.blood_type === type);
      if (!item) continue;
      nextEditing.add(type);
      nextDrafts[type] = String(item.units_available);
    }
    setEditing(nextEditing);
    setDrafts(nextDrafts);
    setRowErrors({});
  };

  const cancelEdit = (types?: BloodType[]) => {
    if (!types) {
      setEditing(new Set());
      setDrafts({});
      setRowErrors({});
      return;
    }
    const nextEditing = new Set(editing);
    const nextDrafts = { ...drafts };
    const nextErrors = { ...rowErrors };
    for (const type of types) {
      nextEditing.delete(type);
      delete nextDrafts[type];
      delete nextErrors[type];
    }
    setEditing(nextEditing);
    setDrafts(nextDrafts);
    setRowErrors(nextErrors);
  };

  const mutation = useMutation({
    mutationFn: async (items: StaffInventoryItem[]) => {
      if (!staff) throw new Error("Not signed in");
      const dirtyTypes = [...editing];
      const updates: { blood_type_id: number; units_available: number }[] = [];
      const errors: Partial<Record<BloodType, string>> = {};

      for (const type of dirtyTypes) {
        const item = items.find((i) => i.blood_type === type);
        if (!item) continue;
        const raw = drafts[type] ?? "";
        const parsed = Number(raw);
        if (!Number.isInteger(parsed) || parsed < 0) {
          errors[type] = messages.hospital.inventory.invalidUnits;
          continue;
        }
        if (parsed !== item.units_available) {
          updates.push({
            blood_type_id: item.blood_type_id,
            units_available: parsed,
          });
        }
      }

      if (Object.keys(errors).length > 0) {
        setRowErrors(errors);
        throw new Error("VALIDATION");
      }

      await upsertStaffInventory(staff.hospital_id, staff.id, updates);
      return updates;
    },
    onMutate: async () => {
      if (!hospitalId || !query.data) return { previous: undefined };
      // Skip optimistic write when validation will fail or nothing changed.
      const hasInvalid = [...editing].some((type) => {
        const raw = drafts[type] ?? "";
        const parsed = Number(raw);
        return !Number.isInteger(parsed) || parsed < 0;
      });
      if (hasInvalid) return { previous: query.data };

      await queryClient.cancelQueries({
        queryKey: ["hospital", "inventory", hospitalId],
      });
      const previous = query.data;
      const optimistic = previous.map((item) => {
        if (!editing.has(item.blood_type)) return item;
        const parsed = Number(drafts[item.blood_type]);
        if (!Number.isInteger(parsed) || parsed < 0) return item;
        return {
          ...item,
          units_available: parsed,
          status: inventoryStatus(
            parsed,
            item.threshold_low,
            item.threshold_critical,
          ),
          updated_at: new Date().toISOString(),
        };
      });
      queryClient.setQueryData(["hospital", "inventory", hospitalId], optimistic);
      return { previous };
    },
    onError: (error, _vars, context) => {
      if (hospitalId && context?.previous) {
        queryClient.setQueryData(
          ["hospital", "inventory", hospitalId],
          context.previous,
        );
      }
      if (error instanceof Error && error.message === "VALIDATION") return;
      toast.error(messages.hospital.inventory.saveError, {
        description:
          error instanceof Error ? error.message : messages.errors.genericBody,
      });
    },
    onSuccess: async () => {
      toast.success(messages.hospital.inventory.saveSuccess);
      setEditing(new Set());
      setDrafts({});
      setRowErrors({});
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["hospital", "inventory", hospitalId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["hospital", "dashboard", "inventory", hospitalId],
        }),
      ]);
    },
  });

  if (!staff) return null;

  const items = query.data ?? [];

  const onDraftChange = (type: BloodType, value: string) => {
    setDrafts((prev) => ({
      ...prev,
      [type]: value,
    }));
    setRowErrors((prev) => {
      const next = { ...prev };
      delete next[type];
      return next;
    });
  };

  return (
    <section className="flex w-full min-w-0 flex-col gap-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold text-foreground">
            {messages.hospital.inventory.title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {messages.hospital.inventory.description}
          </p>
        </div>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          {editing.size > 0 ? (
            <>
              <Button
                type="button"
                variant="outline"
                className={cn(secondaryActionClass, "w-full sm:w-auto")}
                disabled={mutation.isPending}
                onClick={() => cancelEdit()}
              >
                <X aria-hidden className="mr-2 size-4" />
                {messages.hospital.inventory.cancel}
              </Button>
              <Button
                type="button"
                className="h-11 w-full sm:w-auto"
                disabled={mutation.isPending || !query.data}
                onClick={() => query.data && mutation.mutate(query.data)}
              >
                {mutation.isPending ? (
                  <Loader2 aria-hidden className="mr-2 size-4 animate-spin" />
                ) : (
                  <Save aria-hidden className="mr-2 size-4" />
                )}
                {messages.hospital.inventory.saveAll}
              </Button>
            </>
          ) : (
            <Button
              type="button"
              variant="outline"
              className={cn(secondaryActionClass, "w-full sm:w-auto")}
              disabled={!query.data || query.data.length === 0}
              onClick={() => query.data && startEdit(query.data)}
            >
              <Pencil aria-hidden className="mr-2 size-4" />
              {messages.hospital.inventory.updateAll}
            </Button>
          )}
        </div>
      </header>

      {query.isLoading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Skeleton className="h-36 w-full rounded-xl" />
          <Skeleton className="h-36 w-full rounded-xl" />
          <Skeleton className="h-36 w-full rounded-xl" />
          <Skeleton className="h-36 w-full rounded-xl" />
        </div>
      ) : query.isError ? (
        <div className={cn(cardClass, "flex flex-col items-start gap-3 p-4 sm:p-6")}>
          <p className="text-sm font-medium text-emergency">
            {messages.hospital.inventory.loadError}
          </p>
          <Button
            type="button"
            variant="outline"
            className={secondaryActionClass}
            onClick={() => void query.refetch()}
          >
            <RefreshCw aria-hidden className="mr-2 size-4" />
            {messages.hospital.inventory.retry}
          </Button>
        </div>
      ) : (
        <>
          <ul className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:hidden">
            {items.map((item) => (
              <InventoryCard
                key={item.blood_type}
                item={item}
                editing={editing.has(item.blood_type)}
                draft={drafts[item.blood_type] ?? ""}
                error={rowErrors[item.blood_type]}
                pending={mutation.isPending}
                onDraftChange={onDraftChange}
                onUpdate={() => startEdit([item], [item.blood_type])}
                onCancel={() => cancelEdit([item.blood_type])}
              />
            ))}
          </ul>

          <div className={cn(cardClass, "hidden min-w-0 overflow-hidden lg:block")}>
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>{messages.hospital.inventory.colType}</TableHead>
                  <TableHead>{messages.hospital.inventory.colUnits}</TableHead>
                  <TableHead>{messages.hospital.inventory.colStatus}</TableHead>
                  <TableHead>{messages.hospital.inventory.colUpdated}</TableHead>
                  <TableHead className="text-right">
                    {messages.hospital.inventory.colActions}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => (
                  <TableRow key={item.blood_type} className="hover:bg-slate-50">
                    <TableCell
                      className={cn(
                        "border-l-4 text-base font-semibold text-foreground",
                        STOCK_RAIL[item.status],
                      )}
                    >
                      {item.blood_type}
                    </TableCell>
                    <TableCell>
                      <UnitsControl
                        item={item}
                        editing={editing.has(item.blood_type)}
                        draft={drafts[item.blood_type] ?? ""}
                        error={rowErrors[item.blood_type]}
                        idPrefix="table"
                        prominent={false}
                        onDraftChange={onDraftChange}
                      />
                    </TableCell>
                    <TableCell>
                      <StockStatus status={item.status} />
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {updatedLabel(item.updated_at)}
                    </TableCell>
                    <TableCell className="text-right">
                      <RowAction
                        editing={editing.has(item.blood_type)}
                        pending={mutation.isPending}
                        onUpdate={() => startEdit([item], [item.blood_type])}
                        onCancel={() => cancelEdit([item.blood_type])}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}
    </section>
  );
}

function InventoryCard({
  item,
  editing,
  draft,
  error,
  pending,
  onDraftChange,
  onUpdate,
  onCancel,
}: {
  item: StaffInventoryItem;
  editing: boolean;
  draft: string;
  error: string | undefined;
  pending: boolean;
  onDraftChange: (type: BloodType, value: string) => void;
  onUpdate: () => void;
  onCancel: () => void;
}) {
  return (
    <li
      className={cn(
        cardClass,
        "flex min-w-0 flex-col gap-3 border-l-4 p-4",
        STOCK_RAIL[item.status],
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">
            {messages.hospital.inventory.colType}
          </p>
          <p className="text-xl font-semibold text-foreground">{item.blood_type}</p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-xs font-medium text-muted-foreground">
            {messages.hospital.inventory.colUnits}
          </p>
          <UnitsControl
            item={item}
            editing={editing}
            draft={draft}
            error={error}
            idPrefix="card"
            prominent
            showError={false}
            onDraftChange={onDraftChange}
          />
        </div>
      </div>
      {error ? (
        <p
          id={`units-error-card-${item.blood_type}`}
          className="text-xs font-medium text-emergency"
          role="alert"
        >
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <StockStatus status={item.status} />
        <p className="text-sm text-muted-foreground">{updatedLabel(item.updated_at)}</p>
      </div>
      <RowAction
        editing={editing}
        pending={pending}
        fullWidth
        onUpdate={onUpdate}
        onCancel={onCancel}
      />
    </li>
  );
}

function UnitsControl({
  item,
  editing,
  draft,
  error,
  idPrefix,
  prominent,
  showError = true,
  onDraftChange,
}: {
  item: StaffInventoryItem;
  editing: boolean;
  draft: string;
  error: string | undefined;
  idPrefix: string;
  prominent: boolean;
  showError?: boolean;
  onDraftChange: (type: BloodType, value: string) => void;
}) {
  if (!editing) {
    return (
      <span
        className={cn(
          "font-bold tabular-nums text-foreground",
          prominent ? "text-3xl leading-none" : "text-lg",
        )}
      >
        {item.units_available}
      </span>
    );
  }

  const errorId = `units-error-${idPrefix}-${item.blood_type}`;

  return (
    <div className={cn("flex flex-col gap-1", prominent && "items-end")}>
      <Input
        type="number"
        inputMode="numeric"
        min={0}
        step={1}
        className="h-11 w-24 bg-white text-center text-base font-semibold text-foreground"
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        value={draft}
        onChange={(event) => onDraftChange(item.blood_type, event.target.value)}
      />
      {showError && error ? (
        <p id={errorId} className="text-xs font-medium text-emergency" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function RowAction({
  editing,
  pending,
  fullWidth = false,
  onUpdate,
  onCancel,
}: {
  editing: boolean;
  pending: boolean;
  fullWidth?: boolean;
  onUpdate: () => void;
  onCancel: () => void;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      className={cn(secondaryActionClass, fullWidth ? "w-full" : "w-auto")}
      disabled={pending}
      onClick={editing ? onCancel : onUpdate}
    >
      {editing ? messages.hospital.inventory.cancel : messages.hospital.inventory.update}
    </Button>
  );
}

function StockStatus({ status }: { status: InventoryStatus }) {
  return (
    <span className={cn("text-xs font-semibold", STOCK_TEXT[status])}>
      {messages.hospital.inventory.statusLabel[status]}
    </span>
  );
}

function updatedLabel(iso: string | null): string {
  return iso ? formatUpdated(iso) : messages.hospital.inventory.neverUpdated;
}

function formatUpdated(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return iso;
  const mins = Math.max(0, Math.floor((Date.now() - then) / 60_000));
  if (mins < 1) return messages.request.postedJustNow;
  if (mins < 60) return messages.request.postedMinutesAgo(mins);
  const hours = Math.floor(mins / 60);
  if (hours < 48) return messages.request.postedHoursAgo(hours);
  return messages.request.postedDaysAgo(Math.floor(hours / 24));
}
