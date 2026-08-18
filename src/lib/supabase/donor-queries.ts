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
import { isDonorCompatible } from "@/lib/blood/compatibility";
import { findCity } from "@/lib/constants/cities";
import { haversineKm, roundDistanceKm } from "@/lib/geo/haversine";
import { createClient } from "@/lib/supabase/client";
import {
  DONOR_SELECT,
  DonorRowWithType,
  fetchDonorForUser,
  mapDonorRow,
} from "@/lib/supabase/donor-auth";

type HospitalJoin = {
  name: string;
  city: string;
  latitude: number;
  longitude: number;
};

type BloodRequestRow = {
  id: number;
  units_needed: number;
  urgency: "critical" | "urgent" | "routine";
  status: string;
  contact_name: string;
  contact_phone: string;
  created_at: string;
  blood_types: { code: string } | { code: string }[] | null;
  hospitals: HospitalJoin | HospitalJoin[] | null;
};

const BLOOD_REQUEST_SELECT = `
  id, units_needed, urgency, status, contact_name, contact_phone, created_at,
  blood_types ( code ),
  hospitals ( name, city, latitude, longitude )
`;

function nestedCode(rel: { code: string } | { code: string }[] | null): string {
  const code = Array.isArray(rel) ? rel[0]?.code : rel?.code;
  return code ?? "";
}

function nestedHospital(
  rel: BloodRequestRow["hospitals"],
): HospitalJoin | null {
  if (!rel) return null;
  return Array.isArray(rel) ? (rel[0] ?? null) : rel;
}

function donorCoordinates(donor: Donor): { lat: number; lon: number } {
  if (donor.latitude != null && donor.longitude != null) {
    return { lat: donor.latitude, lon: donor.longitude };
  }
  const city = findCity(donor.city);
  if (city) return { lat: city.latitude, lon: city.longitude };
  return { lat: 13.4549, lon: -16.579 };
}

function mapToDonorRequestView(
  row: BloodRequestRow,
  donorLat: number,
  donorLon: number,
  myResponse: string | null,
): DonorRequestView {
  const hospital = nestedHospital(row.hospitals);
  if (!hospital) throw new Error("Blood request missing hospital");

  const distance = roundDistanceKm(
    haversineKm(
      donorLat,
      donorLon,
      Number(hospital.latitude),
      Number(hospital.longitude),
    ),
  );

  const accepted = myResponse === "accepted";

  return {
    id: row.id,
    blood_type: nestedCode(row.blood_types) as BloodTypeWithAny,
    units_needed: row.units_needed,
    urgency: row.urgency,
    status: row.status as DonorRequestView["status"],
    hospital_name: hospital.name,
    hospital_city: hospital.city,
    hospital_latitude: Number(hospital.latitude),
    hospital_longitude: Number(hospital.longitude),
    distance_km: distance,
    contact_name: accepted ? row.contact_name : null,
    contact_phone: accepted ? row.contact_phone : null,
    my_response: myResponse,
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

  const donorId = donor.id;
  const { lat, lon } = donorCoordinates(donor);

  const { data: requests, error: reqError } = await supabase
    .from("blood_requests")
    .select(BLOOD_REQUEST_SELECT)
    .in("status", ["open", "partially_fulfilled"])
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false });

  if (reqError) throw reqError;

  const { data: responses, error: respError } = await supabase
    .from("donor_responses")
    .select("blood_request_id, status")
    .eq("donor_id", donorId);

  if (respError) throw respError;

  const responseMap = new Map(
    (responses ?? []).map((r) => [r.blood_request_id, r.status as string]),
  );

  return (requests ?? [])
    .filter((row) => {
      const requestRow = row as unknown as BloodRequestRow;
      const requestType = nestedCode(requestRow.blood_types) as BloodTypeWithAny;
      const donorType = donor.blood_type ?? "unknown";
      return isDonorCompatible(donorType, requestType);
    })
    .map((row) =>
      mapToDonorRequestView(
        row as unknown as BloodRequestRow,
        lat,
        lon,
        responseMap.get(row.id) ?? null,
      ),
    );
}

async function requireAuthenticatedDonor(): Promise<{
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
): Promise<DonorRequestView> {
  const { supabase, donor, donorId } = await requireAuthenticatedDonor();
  const { lat, lon } = donorCoordinates(donor);

  const { data: row, error: reqError } = await supabase
    .from("blood_requests")
    .select(BLOOD_REQUEST_SELECT)
    .eq("id", requestId)
    .maybeSingle();

  if (reqError) throw reqError;
  if (!row) {
    throw new ApiError(404, {
      code: "NOT_FOUND",
      message: "Request not found",
    });
  }

  const requestRow = row as unknown as BloodRequestRow;
  const requestType = nestedCode(requestRow.blood_types) as BloodTypeWithAny;
  const donorType = donor.blood_type ?? "unknown";

  if (!isDonorCompatible(donorType, requestType)) {
    throw new ApiError(403, {
      code: "FORBIDDEN",
      message: "This request does not match your blood type",
    });
  }

  const { data: response, error: respError } = await supabase
    .from("donor_responses")
    .select("status")
    .eq("blood_request_id", requestId)
    .eq("donor_id", donorId)
    .maybeSingle();

  if (respError) throw respError;

  return mapToDonorRequestView(
    requestRow,
    lat,
    lon,
    response?.status ?? null,
  );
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

  const { supabase, donor, donorId } = await requireAuthenticatedDonor();

  const { data: row, error: reqError } = await supabase
    .from("blood_requests")
    .select(BLOOD_REQUEST_SELECT)
    .eq("id", requestId)
    .maybeSingle();

  if (reqError) throw reqError;
  if (!row) {
    throw new ApiError(404, {
      code: "NOT_FOUND",
      message: "Request not found",
    });
  }

  const requestRow = row as unknown as BloodRequestRow;
  if (
    requestRow.status !== "open" &&
    requestRow.status !== "partially_fulfilled"
  ) {
    throw new ApiError(409, {
      code: "CONFLICT",
      message: "Request is no longer open",
    });
  }

  const requestType = nestedCode(requestRow.blood_types) as BloodTypeWithAny;
  const donorType = donor.blood_type ?? "unknown";

  if (!isDonorCompatible(donorType, requestType)) {
    throw new ApiError(403, {
      code: "FORBIDDEN",
      message: "This request does not match your blood type",
    });
  }

  const { data: existing, error: existingError } = await supabase
    .from("donor_responses")
    .select("id, status")
    .eq("blood_request_id", requestId)
    .eq("donor_id", donorId)
    .maybeSingle();

  if (existingError) throw existingError;

  if (existing && existing.status !== "no_response") {
    throw new ApiError(409, {
      code: "CONFLICT",
      message: "Already responded",
    });
  }

  const respondedAt = new Date().toISOString();

  if (existing) {
    const { data: updated, error: updateError } = await supabase
      .from("donor_responses")
      .update({ status, responded_at: respondedAt })
      .eq("id", existing.id)
      .select("id, blood_request_id, donor_id, status, responded_at")
      .single();

    if (updateError) throw updateError;
    return updated as DonorResponse;
  }

  const { data: inserted, error: insertError } = await supabase
    .from("donor_responses")
    .insert({
      blood_request_id: requestId,
      donor_id: donorId,
      status,
      responded_at: respondedAt,
    })
    .select("id, blood_request_id, donor_id, status, responded_at")
    .single();

  if (insertError) throw insertError;
  return inserted as DonorResponse;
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
    notification_pref?: "sms" | "whatsapp" | "both";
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
