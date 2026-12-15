"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Download, Search } from "lucide-react";

import { BloodTypeBadge, VerificationBadge } from "@/components/badges";
import { EmptyState, ErrorState } from "@/components/shared/query-states";
import { RangeSwitch, rangeOptions } from "@/components/shared/range-switch";
import { Button } from "@/components/ui/button";
import { DashboardHeader } from "@/components/ui/dashboard-header";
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
import { useStaffAuth } from "@/lib/auth/staff-auth-context";
import { BLOOD_TYPES, type BloodTypeWithAny } from "@/lib/constants/blood-types";
import { messages } from "@/lib/i18n/messages";
import { downloadCsv } from "@/lib/reports/csv";
import { dayKey, formatDate } from "@/lib/reports/date-range";
import { listHospitalDonationRecords } from "@/lib/supabase/staff-donation-records";

const t = messages.pages.donations;
const c = messages.pages.common;
const RANGES = rangeOptions([30, 90, 365, null]);
const PAGE_SIZE = 25;
const ALL = "all";
const TYPE_ITEMS = [
  { value: ALL, label: c.allBloodTypes },
  ...BLOOD_TYPES.map((b) => ({ value: b, label: b })),
];

export function HospitalDonationRecords() {
  const { staff } = useStaffAuth();
  const hospitalId = staff?.hospital_id;
  const [days, setDays] = useState<number | null>(90);
  const [search, setSearch] = useState("");
  const [bloodType, setBloodType] = useState<string>(ALL);
  const [page, setPage] = useState(1);

  const query = useQuery({
    queryKey: ["hospital", "donation-records", hospitalId, days],
    enabled: hospitalId != null,
    queryFn: () => listHospitalDonationRecords(hospitalId!, days),
    staleTime: 30_000,
  });

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return (query.data ?? []).filter(
      (r) =>
        (bloodType === ALL || r.bloodType === bloodType) &&
        (!needle || (r.donorName ?? "").toLowerCase().includes(needle)),
    );
  }, [query.data, search, bloodType]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const rows = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  function exportCsv() {
    downloadCsv(
      `${t.csvName}-${dayKey(new Date())}.csv`,
      [t.date, t.donor, c.bloodType, t.request, t.verified],
      filtered.map((r) => [
        dayKey(r.donatedAt),
        r.donorName ?? t.donorUnavailable,
        r.bloodType,
        r.requestId ?? t.walkIn,
        r.donorVerified == null ? "" : r.donorVerified ? t.verified : t.unverified,
      ]),
    );
  }

  return (
    <div className="hospital-fade-in flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <DashboardHeader title={t.title} description={t.subtitle} />
        <RangeSwitch
          options={RANGES}
          value={days}
          onChange={(v) => {
            setDays(v);
            setPage(1);
          }}
        />
      </div>

      <div className="surface flex flex-col gap-4 rounded-2xl p-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-end">
          <div className="flex flex-1 flex-col gap-1.5">
            <Label htmlFor="donation-search">{c.search}</Label>
            <div className="relative">
              <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="donation-search"
                className="h-11 pl-9"
                placeholder={t.searchPlaceholder}
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>
          </div>
          <div className="flex flex-col gap-1.5 md:w-56">
            <Label htmlFor="donation-blood-type">{c.bloodType}</Label>
            <Select
              items={TYPE_ITEMS}
              value={bloodType}
              onValueChange={(v) => {
                setBloodType((v as string) || ALL);
                setPage(1);
              }}
            >
              <SelectTrigger id="donation-blood-type" className="h-11 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TYPE_ITEMS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button
            type="button"
            variant="outline"
            className="h-11"
            onClick={exportCsv}
            disabled={filtered.length === 0}
          >
            <Download aria-hidden />
            {c.exportCsv}
          </Button>
        </div>

        {query.isPending ? (
          <div className="flex flex-col gap-2">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : query.isError ? (
          <ErrorState onRetry={() => void query.refetch()} />
        ) : filtered.length === 0 ? (
          <EmptyState preview="list" title={messages.pages.empty.donationsTitle} message={(query.data ?? []).length === 0 ? t.empty : c.noResults} />
        ) : (
          <>
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {t.count(filtered.length, (query.data ?? []).length)}
            </p>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t.date}</TableHead>
                    <TableHead>{t.donor}</TableHead>
                    <TableHead>{c.bloodType}</TableHead>
                    <TableHead>{t.request}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="tabular-nums">{formatDate(r.donatedAt)}</TableCell>
                      <TableCell>
                        {r.donorName ? (
                          <span className="flex flex-wrap items-center gap-2">
                            <span className="font-medium text-foreground">{r.donorName}</span>
                            {r.donorVerified != null ? <VerificationBadge verified={r.donorVerified} /> : null}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">{t.donorUnavailable}</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <BloodTypeBadge type={r.bloodType as BloodTypeWithAny} size="sm" />
                      </TableCell>
                      <TableCell>
                        {r.requestId != null ? (
                          <Link
                            href={`/hospital/requests/${r.requestId}`}
                            className="font-medium text-primary underline-offset-4 hover:underline"
                          >
                            #{r.requestId}
                          </Link>
                        ) : (
                          <span className="text-muted-foreground">{t.walkIn}</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            {pages > 1 ? (
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm text-muted-foreground">{t.pageStatus(current, pages)}</p>
                <div className="flex gap-2">
                  <Button type="button" variant="outline" className="h-11" disabled={current <= 1} onClick={() => setPage(current - 1)}>
                    {t.previous}
                  </Button>
                  <Button type="button" variant="outline" className="h-11" disabled={current >= pages} onClick={() => setPage(current + 1)}>
                    {t.next}
                  </Button>
                </div>
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
