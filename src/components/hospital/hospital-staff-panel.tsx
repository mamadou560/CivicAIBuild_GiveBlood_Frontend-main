"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Info, MoreHorizontal } from "lucide-react";
import { toast } from "sonner";

import { StaffFormDialog } from "@/components/admin/create-staff-dialog";
import { EmptyState, ErrorState } from "@/components/shared/query-states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DashboardHeader } from "@/components/ui/dashboard-header";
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
import { useStaffAuth } from "@/lib/auth/staff-auth-context";
import { messages } from "@/lib/i18n/messages";
import {
  addHospitalTeamMember,
  listHospitalTeam,
  updateHospitalTeamMember,
  type TeamMember,
} from "@/lib/supabase/staff-team";

const t = messages.pages.staff;
type Patch = { role?: "admin" | "staff"; is_active?: boolean };

export function HospitalStaffPanel() {
  const { staff } = useStaffAuth();
  const hospitalId = staff?.hospital_id;
  const isAdmin = staff?.role === "admin";
  const queryClient = useQueryClient();
  const queryKey = ["hospital", "team", hospitalId] as const;
  const [confirming, setConfirming] = useState<TeamMember | null>(null);

  const query = useQuery({
    queryKey,
    enabled: hospitalId != null,
    queryFn: () => listHospitalTeam(hospitalId!),
    staleTime: 30_000,
  });

  const update = useMutation({
    mutationFn: ({ id, patch }: { id: number; patch: Patch }) =>
      updateHospitalTeamMember(id, patch),
    onSuccess: () => {
      toast.success(t.updated);
      void queryClient.invalidateQueries({ queryKey });
    },
    onError: (err) => {
      toast.error(err instanceof ApiError && err.code === "FORBIDDEN" ? err.message : t.updateError);
    },
  });

  async function create(body: Parameters<typeof addHospitalTeamMember>[0]) {
    const created = await addHospitalTeamMember(body);
    toast.success(t.created);
    void queryClient.invalidateQueries({ queryKey });
    return created;
  }

  function apply(member: TeamMember, patch: Patch) {
    update.mutate({ id: member.id, patch });
  }

  return (
    <div className="hospital-fade-in flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <DashboardHeader title={t.title} description={t.subtitle} />
        {isAdmin ? <StaffFormDialog onCreate={create} /> : null}
      </div>

      {!isAdmin ? (
        <p className="flex items-start gap-2 rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground">
          <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
          {t.readOnlyNote}
        </p>
      ) : null}

      <div className="surface rounded-2xl p-2 sm:p-4">
        {query.isPending ? (
          <div className="flex flex-col gap-2 p-2">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : query.isError ? (
          <ErrorState onRetry={() => void query.refetch()} />
        ) : query.data.length === 0 ? (
          <EmptyState preview="list" title={messages.pages.empty.staffTitle} message={t.empty} />
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t.name}</TableHead>
                  <TableHead>{t.role}</TableHead>
                  <TableHead>{t.status}</TableHead>
                  {isAdmin ? <TableHead className="text-right">{t.actions}</TableHead> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {query.data.map((m) => {
                  const isSelf = m.id === staff?.id;
                  return (
                    <TableRow key={m.id} className={m.is_active ? undefined : "opacity-70"}>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="flex items-center gap-2 font-medium text-foreground">
                            {m.name}
                            {isSelf ? <Badge variant="secondary">{t.you}</Badge> : null}
                          </span>
                          <span className="text-xs text-muted-foreground">{m.email}</span>
                        </div>
                      </TableCell>
                      <TableCell>{t.roles[m.role]}</TableCell>
                      <TableCell>
                        <span className="inline-flex items-center gap-1.5 text-sm">
                          <span
                            aria-hidden
                            className={`size-2 rounded-full ${m.is_active ? "bg-green-600" : "bg-slate-400"}`}
                          />
                          {m.is_active ? t.active : t.inactive}
                        </span>
                      </TableCell>
                      {isAdmin ? (
                        <TableCell className="text-right">
                          {isSelf ? null : (
                            <DropdownMenu>
                              <DropdownMenuTrigger
                                render={
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="size-11"
                                    aria-label={`${t.actions}: ${m.name}`}
                                    disabled={update.isPending}
                                  />
                                }
                              >
                                <MoreHorizontal aria-hidden />
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem
                                  onClick={() =>
                                    apply(m, { role: m.role === "admin" ? "staff" : "admin" })
                                  }
                                >
                                  {m.role === "admin" ? t.makeStaff : t.makeAdmin}
                                </DropdownMenuItem>
                                {m.is_active ? (
                                  <DropdownMenuItem variant="destructive" onClick={() => setConfirming(m)}>
                                    {t.deactivate}
                                  </DropdownMenuItem>
                                ) : (
                                  <DropdownMenuItem onClick={() => apply(m, { is_active: true })}>
                                    {t.reactivate}
                                  </DropdownMenuItem>
                                )}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          )}
                        </TableCell>
                      ) : null}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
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
          apply(m, { is_active: false });
          setConfirming(null);
        }}
      />
    </div>
  );
}

export function DeactivateDialog<T>({
  member,
  title,
  body,
  cancel,
  confirm,
  onClose,
  onConfirm,
}: {
  member: T | null;
  title: string;
  body: string;
  cancel: string;
  confirm: string;
  onClose: () => void;
  onConfirm: (member: T) => void;
}) {
  return (
    <Dialog open={member != null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{body}</DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2 sm:justify-end">
          <Button type="button" variant="outline" className="h-11" onClick={onClose}>
            {cancel}
          </Button>
          <Button
            type="button"
            className="h-11 bg-red-600 text-white hover:bg-red-600/90"
            onClick={() => member != null && onConfirm(member)}
          >
            {confirm}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
