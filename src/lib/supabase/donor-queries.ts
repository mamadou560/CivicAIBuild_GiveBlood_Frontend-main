import type {
  BloodTypeWithAny,
  DonationRecord,
  Donor,
  DonorRequestView,
  DonorResponse,
  DonorResponseStatus,
  UpdateDonorRequest,
} from "@/lib/api/donor";
import { ApiError } from "@/lib/api/errors";
import { messages } from "@/lib/i18n/messages";
import { findCity } from "@/lib/constants/cities";
import { haversineKm, roundDistanceKm } from "@/lib/geo/haversine";
import type { BloodType } from "@/lib/constants/blood-types";
import { createClient } from "@/lib/supabase/client";
import {
  DONOR_SELECT,
  DonorRowWithType,
  fetchDonorForUser,
  mapDonorRow,
} from "@/lib/supabase/donor-auth";

type DonorRequestRpcRow = {
  id: number;
  blood_type: string;
  units_needed: number;
  urgency: "critical" | "urgent" | "routine";
  status: DonorRequestView["status"];
  hospital_name: string;
  hospital_city: string;
  hospital_latitude: number;
  hospital_longitude: number;
  contact_name: string | null;
  contact_phone: string | null;
  my_response: string | null;
  created_at: string;
  my_en_route_at?: string | null;
  my_arrived_at?: string | null;
  my_donated_at?: string | null;
};

/** Request detail plus the donor’s own arrival progress (detail RPC only). */
export type DonorRequestDetail = DonorRequestView & {
  my_en_route_at: string | null;
  my_arrived_at: string | null;
  my_donated_at: string | null;
};

function donorCoordinates(donor: Donor): { lat: number; lon: number } {
  if (donor.latitude != null && donor.longitude != null) {
    return { lat: donor.latitude, lon: donor.longitude };
  }
  const city = findCity(donor.city);
  if (city) return { lat: city.latitude, lon: city.longitude };
  return { lat: 13.4549, lon: -16.579 };
}

function mapRpcError(error: { code?: string; message?: string }): never {
  const pg = error.code ?? "";
  const message = (error.message ?? "").toUpperCase();

  if (pg === "P0002" || message.includes("NOT_FOUND")) {
    throw new ApiError(404, {
      code: "NOT_FOUND",
      message: "Request not found",
    });
  }
  if (pg === "P0001" || message.includes("CONFLICT")) {
    throw new ApiError(409, {
      code: "CONFLICT",
      message: "Already responded",
    });
  }
  if (message.includes("NOT_AVAILABLE")) {
    throw new ApiError(403, {
      code: "FORBIDDEN",
      message: messages.request.notAvailable,
    });
  }
  if (message.includes("NOT_ELIGIBLE")) {
    throw new ApiError(403, {
      code: "FORBIDDEN",
      message: messages.request.notEligible,
    });
  }
  if (pg === "42501" || message.includes("FORBIDDEN")) {
    throw new ApiError(403, {
      code: "FORBIDDEN",
      message: messages.errors.genericBody,
    });
  }
  if (pg === "22023" || message.includes("VALIDATION")) {
    throw new ApiError(400, {
      code: "VALIDATION_FAILED",
      message: "Invalid response status",
    });
  }

  throw new ApiError(500, {
    code: "SERVER_ERROR",
    message: error.message || messages.errors.genericBody,
  });
}

function mapRpcToView(
  row: DonorRequestRpcRow,
  donorLat: number,
  donorLon: number,
): DonorRequestView {
  return {
    id: row.id,
    blood_type: row.blood_type as BloodTypeWithAny,
    units_needed: row.units_needed,
    urgency: row.urgency,
    status: row.status,
    hospital_name: row.hospital_name,
    hospital_city: row.hospital_city,
    hospital_latitude: Number(row.hospital_latitude),
    hospital_longitude: Number(row.hospital_longitude),
    distance_km: roundDistanceKm(
      haversineKm(
        donorLat,
        donorLon,
        Number(row.hospital_latitude),
        Number(row.hospital_longitude),
      ),
    ),
    contact_name: row.contact_name,
    contact_phone: row.contact_phone,
    my_response: row.my_response,
    created_at: row.created_at,
  };
}

export async function updateDonorAvailability(
  isAvailable: boolean,
): Promise<Donor> {
  const supabase = createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) throw authError;
  if (!user) throw new Error("Not authenticated");

  const { data, error } = await supabase
    .from("donors")
    .update({ is_available: isAvailable })
    .eq("auth_user_id", user.id)
    .select(DONOR_SELECT)
    .single();

  if (error) throw error;
  return mapDonorRow(data as DonorRowWithType);
}

export async function fetchActiveRequests(): Promise<DonorRequestView[]> {
  const { supabase, donor } = await requireAuthenticatedDonor();
  const { lat, lon } = donorCoordinates(donor);

  const { data, error } = await supabase.rpc("donor_active_requests");
  if (error) mapRpcError(error);

  return ((data ?? []) as DonorRequestRpcRow[])
    .filter((row) => row.my_response == null || row.my_response === "no_response")
    .map((row) => mapRpcToView(row, lat, lon));
}

export async function requireAuthenticatedDonor(): Promise<{
  supabase: ReturnType<typeof createClient>;
  donor: Donor;
  donorId: number;
}> {
  const supabase = createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) throw authError;
  if (!user) throw new Error("Not authenticated");

  const donor = await fetchDonorForUser(user.id);
  if (!donor) throw new Error("Donor profile not found");
  if (donor.id == null) throw new Error("Donor profile missing id");

  return { supabase, donor, donorId: donor.id };
}

export async function fetchDonorRequest(
  requestId: number,
): Promise<DonorRequestDetail> {
  const { supabase, donor } = await requireAuthenticatedDonor();
  const { lat, lon } = donorCoordinates(donor);

  const { data, error } = await supabase.rpc("donor_request_by_id", {
    p_request_id: requestId,
  });
  if (error) mapRpcError(error);

  const row = ((data ?? []) as DonorRequestRpcRow[])[0];
  if (!row) {
    throw new ApiError(404, {
      code: "NOT_FOUND",
      message: "Request not found",
    });
  }

  return {
    ...mapRpcToView(row, lat, lon),
    my_en_route_at: row.my_en_route_at ?? null,
    my_arrived_at: row.my_arrived_at ?? null,
    my_donated_at: row.my_donated_at ?? null,
  };
}

/** Tell the hospital the donor has set off. Idempotent; returns the timestamp. */
export async function markDonorEnRoute(requestId: number): Promise<string> {
  const { supabase } = await requireAuthenticatedDonor();
  const { data, error } = await supabase.rpc("donor_mark_en_route", {
    p_request_id: requestId,
  });
  if (error) mapRpcError(error);
  return String(data);
}

export async function respondToDonorRequest(
  requestId: number,
  status: DonorResponseStatus,
): Promise<DonorResponse> {
  if (status !== "accepted" && status !== "declined") {
    throw new ApiError(400, {
      code: "VALIDATION_FAILED",
      message: "Invalid response status",
    });
  }

  const { supabase } = await requireAuthenticatedDonor();
  const { data, error } = await supabase.rpc("donor_respond_to_request", {
    p_request_id: requestId,
    p_status: status,
  });
  if (error) mapRpcError(error);

  const row = ((data ?? []) as DonorResponse[])[0];
  if (!row) {
    throw new ApiError(500, {
      code: "SERVER_ERROR",
      message: messages.errors.genericBody,
    });
  }
  return row;
}

type DonationRow = {
  id: number;
  donated_at: string;
  blood_types: { code: string } | { code: string }[] | null;
  hospitals: { name: string } | { name: string }[] | null;
};

const DONATION_SELECT = `
  id, donated_at,
  blood_types ( code ),
  hospitals ( name )
`;

function mapDonationRow(row: DonationRow): DonationRecord {
  const bloodTypeRel = row.blood_types;
  const bloodCode = Array.isArray(bloodTypeRel)
    ? bloodTypeRel[0]?.code
    : bloodTypeRel?.code;
  const hospitalRel = row.hospitals;
  const hospitalName = Array.isArray(hospitalRel)
    ? hospitalRel[0]?.name
    : hospitalRel?.name;

  return {
    id: row.id,
    hospital_name: hospitalName ?? "",
    blood_type: (bloodCode ?? "unknown") as DonationRecord["blood_type"],
    donated_at: row.donated_at,
  };
}

async function assertPhoneAvailable(
  supabase: ReturnType<typeof createClient>,
  phone: string,
  donorId: number,
): Promise<void> {
  const { data, error } = await supabase
    .from("donors")
    .select("id")
    .eq("phone", phone)
    .neq("id", donorId)
    .maybeSingle();

  if (error) throw error;
  if (data) {
    throw new ApiError(409, {
      code: "CONFLICT",
      message: messages.auth.duplicatePhone,
      details: { phone: [messages.auth.duplicatePhone] },
    });
  }
}

export async function checkPhoneAvailable(phone: string): Promise<void> {
  const { supabase, donorId } = await requireAuthenticatedDonor();
  await assertPhoneAvailable(supabase, phone, donorId);
}

export async function fetchDonations(): Promise<DonationRecord[]> {
  const { supabase, donorId } = await requireAuthenticatedDonor();

  const { data, error } = await supabase
    .from("donations")
    .select(DONATION_SELECT)
    .eq("donor_id", donorId)
    .order("donated_at", { ascending: false });

  if (error) throw error;
  return (data ?? []).map((row) =>
    mapDonationRow(row as unknown as DonationRow),
  );
}

/**
 * Record the signed-in donor's own blood group (e.g. after registering with
 * "I don't know my blood type"). Refused once a centre has verified it.
 */
export async function setDonorBloodType(bloodType: BloodType): Promise<Donor> {
  const supabase = createClient();
  const { error } = await supabase.rpc("donor_set_blood_type", {
    p_blood_type_code: bloodType,
  });
  if (error) {
    if (error.message.includes("BLOOD_TYPE_VERIFIED")) {
      throw new ApiError(409, {
        code: "CONFLICT",
        message: messages.profile.bloodTypeLocked,
        details: { blood_type: [messages.profile.bloodTypeLocked] },
      });
    }
    if (error.message.includes("VALIDATION_FAILED")) {
      throw new ApiError(400, {
        code: "VALIDATION_FAILED",
        message: messages.profile.bloodTypeRequired,
        details: { blood_type: [messages.profile.bloodTypeRequired] },
      });
    }
    throw error;
  }
  const { donor } = await requireAuthenticatedDonor();
  return donor;
}

export async function updateDonorProfile(
  input: UpdateDonorRequest,
): Promise<Donor> {
  const { supabase, donor, donorId } = await requireAuthenticatedDonor();

  const entries = Object.entries(input).filter(
    ([, value]) => value !== undefined,
  );
  if (entries.length === 0) {
    throw new ApiError(400, {
      code: "VALIDATION_FAILED",
      message: "At least one field required",
      details: { body: ["At least one field required"] },
    });
  }

  if (input.phone && input.phone !== donor.phone) {
    await assertPhoneAvailable(supabase, input.phone, donorId);
  }

  const patch: {
    name?: string;
    phone?: string;
    city?: string;
    latitude?: number | null;
    longitude?: number | null;
    notification_pref?: "sms" | "whatsapp" | "both" | "email";
  } = {};
  if (input.name !== undefined) patch.name = input.name;
  if (input.phone !== undefined) patch.phone = input.phone;
  if (input.city !== undefined) patch.city = input.city;
  if (input.notification_pref !== undefined) {
    patch.notification_pref = input.notification_pref;
  }

  const cityChanged =
    input.city !== undefined && input.city !== donor.city;
  const hasExplicitCoords =
    input.latitude !== undefined || input.longitude !== undefined;

  if (input.latitude !== undefined) patch.latitude = input.latitude;
  if (input.longitude !== undefined) patch.longitude = input.longitude;

  if (cityChanged && !hasExplicitCoords && input.city) {
    const city = findCity(input.city);
    if (city) {
      patch.latitude = city.latitude;
      patch.longitude = city.longitude;
    }
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError) throw authError;
  if (!user) throw new Error("Not authenticated");

  const { data, error } = await supabase
    .from("donors")
    .update(patch)
    .eq("auth_user_id", user.id)
    .select(DONOR_SELECT)
    .single();

  if (error) {
    if (error.code === "23505") {
      throw new ApiError(409, {
        code: "CONFLICT",
        message: messages.auth.duplicatePhone,
        details: { phone: [messages.auth.duplicatePhone] },
      });
    }
    throw error;
  }

  return mapDonorRow(data as DonorRowWithType);
}
