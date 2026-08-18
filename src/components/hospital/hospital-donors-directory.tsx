"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, RefreshCw, Search } from "lucide-react";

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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { BLOOD_TYPES, type BloodType } from "@/lib/constants/blood-types";
import { messages } from "@/lib/i18n/messages";
import {
  listStaffDonors,
  verifyStaffDonor,
  type StaffDonorListItem,
  type StaffDonorSort,
} from "@/lib/supabase/staff-donors";
import { cn } from "@/lib/utils";

const PER_PAGE = 20;

type VerifiedFilter = "all" | "yes" | "no";
type EligibleFilter = "all" | "yes" | "no";
type BloodFilter = BloodType | "all";

export function HospitalDonorsDirectory() {
  const queryClient = useQueryClient();
  const [searchInput, setSearchInput] = React.useState("");
  const [search, setSearch] = React.useState("");
  const [bloodType, setBloodType] = React.useState<BloodFilter>("all");
  const [verified, setVerified] = React.useState<VerifiedFilter>("all");
  const [eligible, setEligible] = React.useState<EligibleFilter>("all");
  const [sort, setSort] = React.useState<StaffDonorSort>("name");
  const [page, setPage] = React.useState(1);
  const [verifyTarget, setVerifyTarget] =
    React.useState<StaffDonorListItem | null>(null);
  const [verifyType, setVerifyType] = React.useState<BloodType>("O+");

  React.useEffect(() => {
    const handle = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(handle);
  }, [searchInput]);

  const query = useQuery({
    queryKey: [
      "hospital",
      "donors",
      search,
      bloodType,
      verified,
      eligible,
      sort,
      page,
    ],
    queryFn: () =>
      listStaffDonors({
        search,
        bloodType,
        verified,
        eligible,
        sort,
        page,
        perPage: PER_PAGE,
      }),
  });

  const totalPages = Math.max(
    1,
    Math.ceil((query.data?.total ?? 0) / PER_PAGE),
  );

  const verifyMutation = useMutation({
    mutationFn: async () => {
      if (!verifyTarget) throw new Error("No donor selected");
      await verifyStaffDonor(verifyTarget.id, verifyType);
    },
    onSuccess: async () => {
      toast.success(messages.hospital.donors.verifySuccess);
      setVerifyTarget(null);
      await queryClient.invalidateQueries({ queryKey: ["hospital", "donors"] });
      await queryClient.invalidateQueries({
        queryKey: ["hospital", "requests"],
      });
    },
    onError: (error) => {
      toast.error(messages.hospital.donors.verifyError, {
        description:
          error instanceof Error ? error.message : messages.errors.genericBody,
      });
    },
  });

  const openVerify = (donor: StaffDonorListItem) => {
    setVerifyTarget(donor);
    setVerifyType(
      donor.blood_type === "unknown" ? "O+" : (donor.blood_type as BloodType),
    );
  };

  return (
    <section className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <header>
        <h1 className="text-2xl font-semibold text-slate-900 md:text-3xl">
          {messages.hospital.donors.title}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          {messages.hospital.donors.description}
        </p>
      </header>

      <div className="flex flex-col gap-3 rounded-xl bg-white p-4 ring-1 ring-slate-200">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
          <div className="flex flex-col gap-2 xl:col-span-2">
            <Label htmlFor="donor-search">
              {messages.hospital.donors.searchLabel}
            </Label>
            <div className="relative">
              <Search
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400"
              />
              <Input
                id="donor-search"
                className="h-11 pl-9"
                placeholder={messages.hospital.donors.searchPlaceholder}
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
              />
            </div>
          </div>

          <FilterSelect
            id="donor-blood-type"
            label={messages.hospital.donors.filterBloodType}
            value={bloodType}
            onChange={(value) => {
              setBloodType(value as BloodFilter);
              setPage(1);
            }}
            options={[
              { value: "all", label: messages.hospital.donors.filterAll },
              ...BLOOD_TYPES.map((type) => ({ value: type, label: type })),
            ]}
          />

          <FilterSelect
            id="donor-verified"
            label={messages.hospital.donors.filterVerified}
            value={verified}
            onChange={(value) => {
              setVerified(value as VerifiedFilter);
              setPage(1);
            }}
            options={[
              { value: "all", label: messages.hospital.donors.filterAll },
              { value: "yes", label: messages.hospital.donors.filterYes },
              { value: "no", label: messages.hospital.donors.filterNo },
            ]}
          />

          <FilterSelect
            id="donor-eligible"
            label={messages.hospital.donors.filterEligible}
            value={eligible}
            onChange={(value) => {
              setEligible(value as EligibleFilter);
              setPage(1);
            }}
            options={[
              { value: "all", label: messages.hospital.donors.filterAll },
              { value: "yes", label: messages.hospital.donors.filterYes },
              { value: "no", label: messages.hospital.donors.filterNo },
            ]}
          />
        </div>

        <FilterSelect
          id="donor-sort"
          label={messages.hospital.donors.sortLabel}
          value={sort}
          onChange={(value) => {
            setSort(value as StaffDonorSort);
            setPage(1);
          }}
          options={[
            { value: "name", label: messages.hospital.donors.sortName },
            { value: "city", label: messages.hospital.donors.sortCity },
            {
              value: "last_donation",
              label: messages.hospital.donors.sortLastDonation,
            },
            {
              value: "total_donations",
              label: messages.hospital.donors.sortTotal,
            },
          ]}
          className="max-w-xs"
        />
      </div>

      {query.isLoading ? (
        <div className="rounded-xl bg-white p-4 ring-1 ring-slate-200">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="mt-2 h-12 w-full" />
          <Skeleton className="mt-2 h-12 w-full" />
        </div>
      ) : query.isError ? (
        <div className="flex flex-col items-start gap-3 rounded-xl bg-white p-6 ring-1 ring-slate-200">
          <p className="text-sm text-slate-700">
            {messages.hospital.donors.loadError}
          </p>
          <Button
            type="button"
            variant="outline"
            className="h-11"
            onClick={() => void query.refetch()}
          >
            <RefreshCw aria-hidden className="mr-2 size-4" />
            {messages.hospital.donors.retry}
          </Button>
        </div>
      ) : !query.data || query.data.items.length === 0 ? (
        <p className="rounded-xl bg-white px-4 py-8 text-center text-sm text-slate-600 ring-1 ring-slate-200">
          {messages.hospital.donors.empty}
        </p>
      ) : (
        <div className="overflow-hidden rounded-xl bg-white ring-1 ring-slate-200">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>{messages.hospital.donors.colName}</TableHead>
                <TableHead>{messages.hospital.donors.colBloodType}</TableHead>
                <TableHead>{messages.hospital.donors.colCity}</TableHead>
                <TableHead>{messages.hospital.donors.colVerified}</TableHead>
                <TableHead>{messages.hospital.donors.colEligible}</TableHead>
                <TableHead>{messages.hospital.donors.colLastDonated}</TableHead>
                <TableHead className="text-right">
                  {messages.hospital.donors.colActions}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {query.data.items.map((donor) => (
                <TableRow key={donor.id}>
                  <TableCell className="font-medium text-slate-900">
                    {donor.name}
                  </TableCell>
                  <TableCell>
                    {donor.blood_type === "unknown" ? (
                      <span className="text-sm text-slate-600">?</span>
                    ) : (
                      <BloodTypeBadge type={donor.blood_type} size="sm" />
                    )}
                  </TableCell>
                  <TableCell className="text-slate-700">{donor.city}</TableCell>
                  <TableCell>
                    <VerificationBadge verified={donor.is_verified} />
                  </TableCell>
                  <TableCell>
                    <span
                      className={cn(
                        "inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1",
                        donor.is_eligible
                          ? "bg-green-50 text-green-800 ring-green-200"
                          : "bg-slate-100 text-slate-700 ring-slate-200",
                      )}
                    >
                      {donor.is_eligible
                        ? messages.hospital.donors.eligibleYes
                        : messages.hospital.donors.eligibleNo}
                    </span>
                  </TableCell>
                  <TableCell className="text-slate-700">
                    {donor.last_donation_date
                      ? formatDate(donor.last_donation_date)
                      : messages.hospital.donors.neverDonated}
                  </TableCell>
                  <TableCell className="text-right">
                    {!donor.is_verified ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-11"
                        onClick={() => openVerify(donor)}
                      >
                        {messages.hospital.donors.verify}
                      </Button>
                    ) : (
                      <span className="text-sm text-slate-400">—</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <div className="flex flex-col gap-3 border-t border-slate-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-slate-600">
              {messages.hospital.donors.pageOf(page, totalPages)}
            </p>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                className="h-11"
                disabled={page <= 1 || query.isFetching}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                {messages.hospital.donors.prevPage}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="h-11"
                disabled={page >= totalPages || query.isFetching}
                onClick={() => setPage((p) => p + 1)}
              >
                {messages.hospital.donors.nextPage}
              </Button>
            </div>
          </div>
        </div>
      )}

      <Dialog
        open={Boolean(verifyTarget)}
        onOpenChange={(open) => {
          if (!open) setVerifyTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{messages.hospital.donors.verifyTitle}</DialogTitle>
            <DialogDescription>
              {verifyTarget
                ? messages.hospital.donors.verifyBody(verifyTarget.name)
                : null}
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-2">
            <Label htmlFor="verify-blood-type">
              {messages.hospital.donors.verifyBloodTypeLabel}
            </Label>
            <select
              id="verify-blood-type"
              className="h-11 rounded-lg border border-input bg-transparent px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              value={verifyType}
              onChange={(event) =>
                setVerifyType(event.target.value as BloodType)
              }
            >
              {BLOOD_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              className="h-11"
              disabled={verifyMutation.isPending}
              onClick={() => setVerifyTarget(null)}
            >
              {messages.hospital.donors.verifyCancel}
            </Button>
            <Button
              type="button"
              className="h-11"
              disabled={verifyMutation.isPending}
              onClick={() => verifyMutation.mutate()}
            >
              {verifyMutation.isPending ? (
                <Loader2 aria-hidden className="mr-2 size-4 animate-spin" />
              ) : null}
              {messages.hospital.donors.verifyConfirm}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

function FilterSelect({
  id,
  label,
  value,
  onChange,
  options,
  className,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <Label htmlFor={id}>{label}</Label>
      <select
        id={id}
        className="h-11 rounded-lg border border-input bg-transparent px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function formatDate(isoDate: string): string {
  const date = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}
