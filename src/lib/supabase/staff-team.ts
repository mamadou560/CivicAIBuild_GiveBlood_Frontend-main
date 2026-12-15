import { ApiError } from "@/lib/api/errors";
import { callRoute } from "@/lib/api/route-client";
import { createStaffClient } from "@/lib/supabase/staff-client";

export interface TeamMember {
  id: number;
  hospital_id: number;
  name: string;
  email: string;
  phone: string;
  role: "admin" | "staff";
  is_active: boolean;
}

export interface NewTeamMember {
  name: string;
  email: string;
  phone: string;
  password: string;
  role: "admin" | "staff";
}

export async function listHospitalTeam(hospitalId: number): Promise<TeamMember[]> {
  const supabase = createStaffClient();
  const { data, error } = await supabase
    .from("hospital_staff")
    .select("id, hospital_id, name, email, phone, role, is_active")
    .eq("hospital_id", hospitalId)
    .order("is_active", { ascending: false })
    .order("role", { ascending: true })
    .order("name", { ascending: true });
  if (error) {
    throw new ApiError(error.code === "42501" ? 403 : 500, {
      code: error.code === "42501" ? "FORBIDDEN" : "SERVER_ERROR",
      message: error.message,
    });
  }
  return data ?? [];
}

export function addHospitalTeamMember(body: NewTeamMember): Promise<TeamMember> {
  return callRoute<TeamMember>("/api/hospital/staff", "POST", body);
}

export function updateHospitalTeamMember(
  id: number,
  patch: { role?: "admin" | "staff"; is_active?: boolean },
): Promise<TeamMember> {
  return callRoute<TeamMember>(`/api/hospital/staff/${id}`, "PATCH", patch);
}
