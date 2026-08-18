import { ApiError } from "@/lib/api/errors";
import { createStaffClient } from "@/lib/supabase/staff-client";

export interface StaffHospitalSettings {
  id: number;
  name: string;
  city: string;
  region: string;
  phone: string;
  operating_hours: string;
}

export async function fetchStaffHospitalSettings(
  hospitalId: number,
): Promise<StaffHospitalSettings> {
  const supabase = createStaffClient();
  const { data, error } = await supabase
    .from("hospitals")
    .select("id, name, city, region, phone, operating_hours")
    .eq("id", hospitalId)
    .maybeSingle();

  if (error) {
    throw new ApiError(error.code === "42501" ? 403 : 500, {
      code: error.code === "42501" ? "FORBIDDEN" : "SERVER_ERROR",
      message: error.message,
    });
  }
  if (!data) {
    throw new ApiError(404, {
      code: "NOT_FOUND",
      message: "Hospital not found.",
    });
  }

  return {
    id: data.id,
    name: data.name,
    city: data.city,
    region: data.region,
    phone: data.phone,
    operating_hours: data.operating_hours,
  };
}

export async function updateStaffHospitalSettings(
  hospitalId: number,
  input: { phone: string; operating_hours: string },
): Promise<StaffHospitalSettings> {
  const supabase = createStaffClient();
  const { data, error } = await supabase
    .from("hospitals")
    .update({
      phone: input.phone,
      operating_hours: input.operating_hours.trim(),
    })
    .eq("id", hospitalId)
    .select("id, name, city, region, phone, operating_hours")
    .maybeSingle();

  if (error) {
    throw new ApiError(error.code === "42501" ? 403 : 500, {
      code: error.code === "42501" ? "FORBIDDEN" : "SERVER_ERROR",
      message: error.message,
    });
  }
  if (!data) {
    throw new ApiError(404, {
      code: "NOT_FOUND",
      message: "Hospital not found.",
    });
  }

  return {
    id: data.id,
    name: data.name,
    city: data.city,
    region: data.region,
    phone: data.phone,
    operating_hours: data.operating_hours,
  };
}

export async function updateStaffAccountSettings(
  staffId: number,
  input: { name: string; phone: string },
): Promise<void> {
  const supabase = createStaffClient();
  const { error } = await supabase
    .from("hospital_staff")
    .update({
      name: input.name.trim(),
      phone: input.phone,
    })
    .eq("id", staffId);

  if (error) {
    throw new ApiError(error.code === "42501" ? 403 : 500, {
      code: error.code === "42501" ? "FORBIDDEN" : "SERVER_ERROR",
      message: error.message,
    });
  }
}
