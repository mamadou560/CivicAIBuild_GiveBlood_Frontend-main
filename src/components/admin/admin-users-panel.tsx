"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Info, MoreHorizontal, Search } from "lucide-react";
import { toast } from "sonner";

import { DeactivateDialog } from "@/components/hospital/hospital-staff-panel";
import { EmptyState, ErrorState } from "@/components/shared/query-states";
import { Button } from "@/components/ui/button";
import { DashboardHeader } from "@/components/ui/dashboard-header";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ApiError } from "@/lib/api/errors";
import { useAdminAuth } from "@/lib/auth/admin-auth-context";
import { messages } from "@/lib/i18n/messages";
import { formatDate } from "@/lib/reports/date-range";
import {
  listAdminAccounts,
  listAllStaffAccounts,
  updateStaffAccountAsAdmin,
  type StaffAccount,
} from "@/lib/supabase/admin-insights";

const t = messages.pages.users;
const ALL = "all";
type Patch = { role?: "admin" | "staff"; is_active?: boolean };

function StatusDot({ active }: { active: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-sm">
      <span aria-hidden className={`size-2 rounded-full ${active ? "bg-green-600" : "bg-slate-400"}`} />
      {active ? t.active : t.inactive}
    </span>
  );
}

function SearchField({ id, value, onChange }: { id: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-1 flex-col gap-1.5">
      <Label htmlFor={id}>{messages.pages.common.search}</Label>
      <div className="relative">
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input id={id} className="h-11 pl-9" placeholder={t.searchPlaceholder} value={value} onChange={(e) => onChange(e.target.value)} />
      </div>
    </div>
  );
}

function matches(needle: string, ...fields: string[]) {
  const n = needle.trim().toLowerCase();
  return !n || fields.some((f) => f.toLowerCase().includes(n));
}

export function AdminUsersPanel() {
  return (
    <div className="flex flex-col gap-6">
      <DashboardHeader title={t.title} description={t.subtitle} />
      <Tabs defaultValue="staff">
        <TabsList>
          <TabsTrigger value="staff">{t.staffTab}</TabsTrigger>
          <TabsTrigger value="admins">{t.adminsTab}</TabsTrigger>
        </TabsList>
        <TabsContent value="staff" className="pt-2">
          <StaffTab />
        </TabsContent>
        <TabsContent value="admins" className="pt-2">
          <AdminsTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function StaffTab() {
  const { canWrite } = useAdminAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [hospital, setHospital] = useState<string>(ALL);
  const [status, setStatus] = useState<string>(ALL);
  const [confirming, setConfirming] = useState<StaffAccount | null>(null);

  const query = useQuery({
    queryKey: ["admin", "staff-accounts"],
    queryFn: listAllStaffAccounts,
    staleTime: 30_000,
  });

  const update = useMutation({
    mutationFn: ({ id, patch }: { id: number; patch: Patch }) => updateStaffAccountAsAdmin(id, patch),
    onSuccess: () => {
      toast.success(t.updated);
      void queryClient.invalidateQueries({ queryKey: ["admin", "staff-accounts"] });
    },
    onError: (err) => {
      toast.error(err instanceof ApiError && err.code === "FORBIDDEN" ? err.message : t.updateError);
    },
  });

  const hospitalItems = useMemo(() => {
    const names = new Map<string, string>();
    for (const s of query.data ?? []) names.set(String(s.hospital_id), s.hospital_name);
    return [
      { value: ALL, label: t.allHospitals },
      ...[...names].sort((a, b) => a[1].localeCompare(b[1])).map(([value, label]) => ({ value, label })),
    ];
  }, [query.data]);

  const statusItems = [
    { value: ALL, label: t.allStatuses },
    { value: "active", label: t.active },
    { value: "inactive", label: t.inactive },
  ];

  const rows = (query.data ?? []).filter(
    (s) =>
      matches(search, s.name, s.email) &&
      (hospital === ALL || String(s.hospital_id) === hospital) &&
      (status === ALL || (status === "active") === s.is_active),
  );

  return (
    <div className="flex flex-col gap-4">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground">
        <Info aria-hidden className="size-4 shrink-0" />
        {canWrite ? t.addStaffHint : t.readOnlyNote}
        {canWrite ? (
          <Link href="/admin/hospitals" className="font-medium text-primary underline-offset-4 hover:underline">
            {t.openCentres}
          </Link>
        ) : null}
      </p>

      <div className="surface flex flex-col gap-4 rounded-2xl p-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-end">
          <SearchField id="staff-search" value={search} onChange={setSearch} />
          <div className="flex flex-col gap-1.5 md:w-60">
            <Label htmlFor="staff-hospital">{t.hospital}</Label>
            <Select items={hospitalItems} value={hospital} onValueChange={(v) => setHospital((v as string) || ALL)}>
              <SelectTrigger id="staff-hospital" className="h-11 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {hospitalItems.map((i) => (
                  <SelectItem key={i.value} value={i.value}>
                    {i.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5 md:w-44">
            <Label htmlFor="staff-status">{t.status}</Label>
            <Select items={statusItems} value={status} onValueChange={(v) => setStatus((v as string) || ALL)}>
              <SelectTrigger id="staff-status" className="h-11 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {statusItems.map((i) => (
                  <SelectItem key={i.value} value={i.value}>
                    {i.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {query.isPending ? (
          <div className="flex flex-col gap-2">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : query.isError ? (
          <ErrorState onRetry={() => void query.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState preview="list" title={messages.pages.empty.usersTitle} message={t.empty} />
        ) : (
          <>
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {t.count(rows.length)}
            </p>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t.name}</TableHead>
                    <TableHead>{t.hospital}</TableHead>
                    <TableHead>{t.role}</TableHead>
                    <TableHead>{t.status}</TableHead>
                    {canWrite ? <TableHead className="text-right">{t.actions}</TableHead> : null}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((s) => (
                    <TableRow key={s.id} className={s.is_active ? undefined : "opacity-70"}>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-medium text-foreground">{s.name}</span>
                          <span className="text-xs text-muted-foreground">{s.email}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Link
                          href={`/admin/hospitals/${s.hospital_id}`}
                          className="underline-offset-4 hover:text-primary hover:underline"
                        >
                          {s.hospital_name}
                        </Link>
                      </TableCell>
                      <TableCell>{t.staffRoles[s.role]}</TableCell>
                      <TableCell>
                        <StatusDot active={s.is_active} />
                      </TableCell>
                      {canWrite ? (
                        <TableCell className="text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger
                              render={
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="size-11"
                                  aria-label={`${t.actions}: ${s.name}`}
                                  disabled={update.isPending}
                                />
                              }
                            >
                              <MoreHorizontal aria-hidden />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem
                                onClick={() =>
                                  update.mutate({ id: s.id, patch: { role: s.role === "admin" ? "staff" : "admin" } })
                                }
                              >
                                {s.role === "admin" ? t.makeStaff : t.makeAdmin}
                              </DropdownMenuItem>
                              {s.is_active ? (
                                <DropdownMenuItem variant="destructive" onClick={() => setConfirming(s)}>
                                  {t.deactivate}
                                </DropdownMenuItem>
                              ) : (
                                <DropdownMenuItem onClick={() => update.mutate({ id: s.id, patch: { is_active: true } })}>
                                  {t.reactivate}
                                </DropdownMenuItem>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      ) : null}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </div>

      <DeactivateDialog
        member={confirming}
        title={confirming ? t.deactivateConfirmTitle(confirming.name) : ""}
        body={t.deactivateConfirmBody}
        cancel={t.cancel}
        confirm={t.deactivate}
        onClose={() => setConfirming(null)}
        onConfirm={(m) => {
          update.mutate({ id: m.id, patch: { is_active: false } });
          setConfirming(null);
        }}
      />
    </div>
  );
}

function AdminsTab() {
  const [search, setSearch] = useState("");
  const query = useQuery({
    queryKey: ["admin", "admin-accounts"],
    queryFn: listAdminAccounts,
    staleTime: 60_000,
  });
  const rows = (query.data ?? []).filter((a) => matches(search, a.name, a.email));

  return (
    <div className="surface flex flex-col gap-4 rounded-2xl p-5">
      <SearchField id="admin-search" value={search} onChange={setSearch} />
      {query.isPending ? (
        <div className="flex flex-col gap-2">
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : query.isError ? (
        <ErrorState onRetry={() => void query.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState preview="list" title={messages.pages.empty.usersTitle} message={t.empty} />
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t.name}</TableHead>
                <TableHead>{t.role}</TableHead>
                <TableHead>{t.status}</TableHead>
                <TableHead>{t.created}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((a) => (
                <TableRow key={a.id}>
                  <TableCell>
                    <div className="flex flex-col">
                      <span className="font-medium text-foreground">{a.name}</span>
                      <span className="text-xs text-muted-foreground">{a.email}</span>
                    </div>
                  </TableCell>
                  <TableCell>{t.adminRoles[a.role]}</TableCell>
                  <TableCell>
                    <StatusDot active={a.is_active} />
                  </TableCell>
                  <TableCell className="tabular-nums">{formatDate(a.created_at)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
