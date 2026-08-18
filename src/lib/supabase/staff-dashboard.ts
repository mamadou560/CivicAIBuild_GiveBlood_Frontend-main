import { ApiError } from "@/lib/api/errors";
import { createStaffClient } from "@/lib/supabase/staff-client";

export interface HospitalTodayStats {
  requests_posted: number;
  donors_responded: number;
  donations_completed: number;
}

function startOfLocalDayIso(): string {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return start.toISOString();
}

/** Today's activity for the signed-in staff hospital (scoped by RLS). */
export async function fetchHospitalTodayStats(
  hospitalId: number,
): Promise<HospitalTodayStats> {
  const supabase = createStaffClient();
  const since = startOfLocalDayIso();

  const [requestsRes, respondedRes, donationsRes] = await Promise.all([
    supabase
      .from("blood_requests")
      .select("id", { count: "exact", head: true })
      .eq("hospital_id", hospitalId)
      .gte("created_at", since),
    supabase
      .from("donor_responses")
      .select("id", { count: "exact", head: true })
      .not("responded_at", "is", null)
      .gte("responded_at", since)
      .in("status", ["accepted", "declined"]),
    supabase
      .from("donations")
      .select("id", { count: "exact", head: true })
      .eq("hospital_id", hospitalId)
      .gte("donated_at", since),
  ]);

  if (requestsRes.error) {
    throw new ApiError(500, {
      code: "SERVER_ERROR",
      message: requestsRes.error.message,
    });
  }
  if (respondedRes.error) {
    throw new ApiError(500, {
      code: "SERVER_ERROR",
      message: respondedRes.error.message,
    });
  }
  if (donationsRes.error) {
    throw new ApiError(500, {
      code: "SERVER_ERROR",
      message: donationsRes.error.message,
    });
  }

  return {
    requests_posted: requestsRes.count ?? 0,
    donors_responded: respondedRes.count ?? 0,
    donations_completed: donationsRes.count ?? 0,
  };
}
