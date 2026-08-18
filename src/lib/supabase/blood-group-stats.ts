import { createClient } from "@/lib/supabase/client";
import { BLOOD_TYPES, type BloodType } from "@/lib/constants/blood-types";

export interface BloodGroupStat {
  code: BloodType;
  donor_count: number;
  percent: number;
}

type RpcRow = {
  code: string;
  donor_count: number | string;
  percent: number | string;
};

export async function fetchBloodGroupStats(): Promise<BloodGroupStat[]> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc("donor_blood_group_stats");

  if (error) {
    // Function missing until migration is applied — surface as empty, not a hard crash.
    const code = error.code ?? "";
    const message = error.message ?? "";
    if (
      code === "PGRST202" ||
      code === "42883" ||
      message.includes("donor_blood_group_stats") ||
      message.toLowerCase().includes("could not find the function")
    ) {
      return BLOOD_TYPES.map((bloodCode) => ({
        code: bloodCode,
        donor_count: 0,
        percent: 0,
      }));
    }
    throw error;
  }

  const byCode = new Map<string, BloodGroupStat>();
  for (const row of (data ?? []) as RpcRow[]) {
    byCode.set(row.code, {
      code: row.code as BloodType,
      donor_count: Number(row.donor_count) || 0,
      percent: Number(row.percent) || 0,
    });
  }

  return BLOOD_TYPES.map(
    (bloodCode) =>
      byCode.get(bloodCode) ?? {
        code: bloodCode,
        donor_count: 0,
        percent: 0,
      },
  );
}
