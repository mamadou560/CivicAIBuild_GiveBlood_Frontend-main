"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, RefreshCw, Search } from "lucide-react";

import { VerificationBadge } from "@/components/badges";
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

const cardClass = "rounded-xl border border-border bg-card shadow-sm";

const secondaryActionClass =
  "h-11 border-border bg-card text-primary hover:bg-primary-subtle hover:text-primary-hover";

const controlClass =
  "h-11 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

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
  // null until staff pick one: never pre-fill a group for an unknown donor.
  const [verifyType, setVerifyType] = React.useState<BloodType | null>(null);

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
      if (!verifyType) throw new Error("No blood type selected");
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
      donor.blood_type === "unknown" ? null : (donor.blood_type as BloodType),
    );
  };

  const donors = query.data?.items ?? [];

  return (
    <section className="flex w-full min-w-0 flex-col gap-6">
      <header className="min-w-0">
        <h1 className="page-title text-foreground">
          {messages.hospital.donors.title}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {messages.hospital.donors.description}
        </p>
      </header>

      <div className={cn(cardClass, "flex min-w-0 flex-col gap-3 p-4")}>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
          <div className="flex min-w-0 flex-col gap-2 xl:col-span-2">
            <Label htmlFor="donor-search">
              {messages.hospital.donors.searchLabel}
            </Label>
            <div className="relative">
              <Search
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                id="donor-search"
                className="h-11 bg-card pl-9 text-foreground"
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
        <div className="flex flex-col gap-3">
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
        </div>
      ) : query.isError ? (
        <div className={cn(cardClass, "flex flex-col items-start gap-3 p-4 sm:p-6")}>
          <p className="text-sm font-medium text-emergency">
            {messages.hospital.donors.loadError}
          </p>
          <Button
            type="button"
            variant="outline"
            className={secondaryActionClass}
            onClick={() => void query.refetch()}
          >
            <RefreshCw aria-hidden className="mr-2 size-4" />
            {messages.hospital.donors.retry}
          </Button>
        </div>
      ) : !query.data || donors.length === 0 ? (
        <p className={cn(cardClass, "px-4 py-8 text-center text-sm text-muted-foreground")}>
          {messages.hospital.donors.empty}
        </p>
      ) : (
        <>
          <ul className="flex min-w-0 flex-col gap-3 lg:hidden">
            {donors.map((donor) => (
              <li key={donor.id} className={cn(cardClass, "flex min-w-0 flex-col gap-3 p-4")}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-base font-semibold break-words text-foreground">
                      {donor.name}
                    </p>
                    <p className="mt-1 text-sm break-words text-muted-foreground">
                      {donor.city}
                    </p>
                  </div>
                  <DonorBloodType type={donor.blood_type} />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <VerificationBadge verified={donor.is_verified} />
                  <EligibleMark eligible={donor.is_eligible} />
                </div>
                <p className="text-sm text-muted-foreground">
                  <span className="font-medium text-foreground">
                    {messages.hospital.donors.colLastDonated}
                  </span>
                  {": "}
                  {donor.last_donation_date
                    ? formatDate(donor.last_donation_date)
                    : messages.hospital.donors.neverDonated}
                </p>
                <DonorAction
                  verified={donor.is_verified}
                  fullWidth
                  onVerify={() => openVerify(donor)}
                />
              </li>
            ))}
          </ul>

          <div className={cn(cardClass, "hidden min-w-0 overflow-hidden lg:block")}>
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
                {donors.map((donor) => (
                  <TableRow key={donor.id} className="hover:bg-slate-50">
                    <TableCell className="font-medium text-foreground">
                      {donor.name}
                    </TableCell>
                    <TableCell>
                      <DonorBloodType type={donor.blood_type} />
                    </TableCell>
                    <TableCell className="text-foreground">{donor.city}</TableCell>
                    <TableCell>
                      <VerificationBadge verified={donor.is_verified} />
                    </TableCell>
                    <TableCell>
                      <EligibleMark eligible={donor.is_eligible} />
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {donor.last_donation_date
                        ? formatDate(donor.last_donation_date)
                        : messages.hospital.donors.neverDonated}
                    </TableCell>
                    <TableCell className="text-right">
                      <DonorAction
                        verified={donor.is_verified}
                        onVerify={() => openVerify(donor)}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className={cn(cardClass, "flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between")}>
            <p className="text-sm text-muted-foreground">
              {messages.hospital.donors.pageOf(page, totalPages)}
            </p>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                className={cn(secondaryActionClass, "flex-1 sm:flex-none")}
                disabled={page <= 1 || query.isFetching}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                {messages.hospital.donors.prevPage}
              </Button>
              <Button
                type="button"
                variant="outline"
                className={cn(secondaryActionClass, "flex-1 sm:flex-none")}
                disabled={page >= totalPages || query.isFetching}
                onClick={() => setPage((p) => p + 1)}
              >
                {messages.hospital.donors.nextPage}
              </Button>
            </div>
          </div>
        </>
      )}

      <Dialog
        open={Boolean(verifyTarget)}
        onOpenChange={(open) => {
          if (!open) setVerifyTarget(null);
        }}
      >
        <DialogContent className="border border-border bg-card text-foreground shadow-sm sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-foreground">
              {messages.hospital.donors.verifyTitle}
            </DialogTitle>
            <DialogDescription>
              {verifyTarget
                ? messages.hospital.donors.verifyBody(verifyTarget.name)
                : null}
            </DialogDescription>
          </DialogHeader>

          <fieldset className="flex min-w-0 flex-col gap-2">
            <legend className="text-sm font-medium text-foreground">
              {messages.hospital.donors.verifyBloodTypeLabel}
            </legend>
            <div
              className="grid grid-cols-4 gap-2"
              role="radiogroup"
              aria-label={messages.hospital.donors.verifyBloodTypeLabel}
            >
              {BLOOD_TYPES.map((type) => {
                const selected = verifyType === type;
                return (
                  <button
                    key={type}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    className={cn(
                      "inline-flex h-11 items-center justify-center rounded-lg border text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                      selected
                        ? "border-primary bg-primary-subtle text-primary"
                        : "border-border bg-card text-foreground hover:bg-primary-subtle",
                    )}
                    onClick={() => setVerifyType(type)}
                  >
                    {type}
                  </button>
                );
              })}
            </div>
            {verifyType === null ? (
              <p className="text-xs text-muted-foreground">
                {messages.hospital.donors.verifyPickType}
              </p>
            ) : null}
          </fieldset>

          <DialogFooter className="border-border bg-card">
            <Button
              type="button"
              variant="outline"
              className={cn(secondaryActionClass, "w-full sm:w-auto")}
              disabled={verifyMutation.isPending}
              onClick={() => setVerifyTarget(null)}
            >
              {messages.hospital.donors.verifyCancel}
            </Button>
            <Button
              type="button"
              className="h-11 w-full sm:w-auto"
              disabled={verifyMutation.isPending || verifyType === null}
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

function DonorBloodType({ type }: { type: StaffDonorListItem["blood_type"] }) {
  if (type === "unknown") {
    return <span className="text-sm text-muted-foreground">?</span>;
  }
  return (
    <span className="inline-flex shrink-0 items-center rounded-full border border-border bg-card px-2.5 py-0.5 text-xs font-semibold text-foreground">
      {type}
    </span>
  );
}

function EligibleMark({ eligible }: { eligible: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold",
        eligible
          ? "bg-success-light text-success"
          : "bg-slate-100 text-muted-foreground",
      )}
    >
      {eligible
        ? messages.hospital.donors.eligibleYes
        : messages.hospital.donors.eligibleNo}
    </span>
  );
}

function DonorAction({
  verified,
  fullWidth = false,
  onVerify,
}: {
  verified: boolean;
  fullWidth?: boolean;
  onVerify: () => void;
}) {
  if (verified) {
    if (fullWidth) return null;
    return <span className="text-sm text-muted-foreground">—</span>;
  }
  return (
    <Button
      type="button"
      variant="outline"
      className={cn(secondaryActionClass, fullWidth ? "w-full" : "w-auto")}
      onClick={onVerify}
    >
      {messages.hospital.donors.verify}
    </Button>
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
        className={controlClass}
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
