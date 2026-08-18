import type { BloodType } from "@/lib/constants/blood-types";
import { BLOOD_TYPES } from "@/lib/constants/blood-types";
import { ApiError } from "@/lib/api/errors";
import { createStaffClient } from "@/lib/supabase/staff-client";

export interface StaffDonorListItem {
  id: number;
  name: string;
  blood_type: BloodType | "unknown";
  city: string;
  is_verified: boolean;
  is_eligible: boolean;
  last_donation_date: string | null;
  total_donations: number;
  next_eligible_date: string | null;
}

export type StaffDonorSort =
  | "name"
  | "last_donation"
  | "total_donations"
  | "city";

export interface ListStaffDonorsOptions {
  search?: string;
  bloodType?: BloodType | "all";
  verified?: "all" | "yes" | "no";
  eligible?: "all" | "yes" | "no";
  sort?: StaffDonorSort;
  page?: number;
  perPage?: number;
}

export interface ListStaffDonorsResult {
  items: StaffDonorListItem[];
  total: number;
  page: number;
  perPage: number;
}

type DonorRow = {
  id: number;
  name: string;
  city: string;
  is_verified: boolean;
  last_donation_date: string | null;
  next_eligible_date: string | null;
  total_donations: number;
  blood_types: { code: string } | { code: string }[] | null;
};

function nestedCode(
  rel: { code: string } | { code: string }[] | null,
): string {
  if (!rel) return "unknown";
  const code = Array.isArray(rel) ? rel[0]?.code : rel.code;
  return code ?? "unknown";
}

function isEligible(nextEligible: string | null, today: string): boolean {
  if (!nextEligible) return true;
  return nextEligible <= today;
}

function todayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export async function listStaffDonors(
  options: ListStaffDonorsOptions = {},
): Promise<ListStaffDonorsResult> {
  const page = Math.max(1, options.page ?? 1);
  const perPage = Math.min(50, Math.max(1, options.perPage ?? 20));
  const from = (page - 1) * perPage;
  const to = from + perPage - 1;
  const today = todayDateString();

  const supabase = createStaffClient();
  let query = supabase
    .from("donors")
    .select(
      `
      id, name, city, is_verified, last_donation_date, next_eligible_date, total_donations,
      blood_types ( code )
    `,
      { count: "exact" },
    )
    .eq("is_active", true);

  const search = options.search?.trim();
  if (search) {
    query = query.or(`name.ilike.%${search}%,city.ilike.%${search}%`);
  }

  if (options.bloodType && options.bloodType !== "all") {
    // Filter via blood type code join is awkward in PostgREST; fetch type id first.
    const { data: typeRow, error: typeError } = await supabase
      .from("blood_types")
      .select("id")
      .eq("code", options.bloodType)
      .maybeSingle();
    if (typeError) {
      throw new ApiError(500, {
        code: "SERVER_ERROR",
        message: typeError.message,
      });
    }
    if (typeRow) {
      query = query.eq("blood_type_id", typeRow.id);
    }
  }

  if (options.verified === "yes") query = query.eq("is_verified", true);
  if (options.verified === "no") query = query.eq("is_verified", false);

  if (options.eligible === "yes") {
    query = query.or(
      `next_eligible_date.is.null,next_eligible_date.lte.${today}`,
    );
  }
  if (options.eligible === "no") {
    query = query.gt("next_eligible_date", today);
  }

  const sort = options.sort ?? "name";
  if (sort === "last_donation") {
    query = query.order("last_donation_date", {
      ascending: false,
      nullsFirst: false,
    });
  } else if (sort === "total_donations") {
    query = query.order("total_donations", { ascending: false });
  } else if (sort === "city") {
    query = query.order("city", { ascending: true });
  } else {
    query = query.order("name", { ascending: true });
  }

  const { data, error, count } = await query.range(from, to);

  if (error) {
    throw new ApiError(error.code === "42501" ? 403 : 500, {
      code: error.code === "42501" ? "FORBIDDEN" : "SERVER_ERROR",
      message: error.message,
    });
  }

  const items = ((data ?? []) as unknown as DonorRow[]).map((row) => {
    const code = nestedCode(row.blood_types);
    return {
      id: row.id,
      name: row.name,
      blood_type: (BLOOD_TYPES.includes(code as BloodType)
        ? code
        : "unknown") as BloodType | "unknown",
      city: row.city,
      is_verified: row.is_verified,
      is_eligible: isEligible(row.next_eligible_date, today),
      last_donation_date: row.last_donation_date,
      total_donations: row.total_donations,
      next_eligible_date: row.next_eligible_date,
    };
  });

  return {
    items,
    total: count ?? items.length,
    page,
    perPage,
  };
}

export async function verifyStaffDonor(
  donorId: number,
  bloodType: BloodType,
): Promise<void> {
  const supabase = createStaffClient();
  const { error } = await supabase.rpc("staff_verify_donor", {
    p_donor_id: donorId,
    p_blood_type_code: bloodType,
  });

  if (error) {
    const msg = error.message.toUpperCase();
    if (msg.includes("NOT_FOUND") || error.code === "P0002") {
      throw new ApiError(404, {
        code: "NOT_FOUND",
        message: "Donor not found.",
      });
    }
    if (msg.includes("FORBIDDEN") || error.code === "42501") {
      throw new ApiError(403, {
        code: "FORBIDDEN",
        message: "You cannot verify this donor.",
      });
    }
    if (msg.includes("VALIDATION") || error.code === "22023") {
      throw new ApiError(400, {
        code: "VALIDATION_FAILED",
        message: "Invalid blood type.",
      });
    }
    throw new ApiError(500, {
      code: "SERVER_ERROR",
      message: error.message,
    });
  }
}
