import type { Donor } from "@/lib/api/donor";
import { getSession } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/client";
import {
  createDonorProfile,
  fetchDonorForUser,
  type CreateDonorProfileInput,
} from "@/lib/supabase/donor-auth";

const KEY = "giveblood.pendingDonor";
const META_KEY = "pending_donor";

export type PendingDonorRegistration = Omit<CreateDonorProfileInput, "authUserId"> & {
  email: string;
};

function storage(): Storage | null {
  if (typeof window === "undefined") return null;
  return window.localStorage;
}

export function savePendingDonor(data: PendingDonorRegistration): void {
  storage()?.setItem(KEY, JSON.stringify(data));
}

export function loadPendingDonor(): PendingDonorRegistration | null {
  const store = storage();
  if (!store) return null;
  const raw = store.getItem(KEY) ?? sessionStorage.getItem(KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as PendingDonorRegistration;
  } catch {
    store.removeItem(KEY);
    sessionStorage.removeItem(KEY);
    return null;
  }
}

export function clearPendingDonor(): void {
  storage()?.removeItem(KEY);
  if (typeof window !== "undefined") sessionStorage.removeItem(KEY);
}

function isPendingDonor(value: unknown): value is PendingDonorRegistration {
  if (!value || typeof value !== "object") return false;
  const data = value as Record<string, unknown>;
  return (
    typeof data.name === "string" &&
    typeof data.phone === "string" &&
    typeof data.bloodType === "string" &&
    typeof data.age === "number" &&
    (data.gender === "male" || data.gender === "female") &&
    typeof data.city === "string" &&
    (data.notificationPref === "sms" ||
      data.notificationPref === "whatsapp" ||
      data.notificationPref === "both" ||
      data.notificationPref === "email")
  );
}

export function pendingDonorFromMetadata(
  metadata: Record<string, unknown> | undefined,
): PendingDonorRegistration | null {
  if (!metadata) return null;
  const raw = metadata[META_KEY];
  return isPendingDonor(raw) ? raw : null;
}

async function clearPendingDonorMetadata(): Promise<void> {
  const supabase = createClient();
  await supabase.auth.updateUser({ data: { [META_KEY]: null } });
}

/** Create the donors row from saved registration once email is confirmed. */
export async function completePendingDonorProfile(
  authUserId: string,
): Promise<Donor | null> {
  const existing = await fetchDonorForUser(authUserId);
  if (existing) {
    clearPendingDonor();
    return existing;
  }

  const session = await getSession();
  const pending =
    loadPendingDonor() ??
    pendingDonorFromMetadata(session?.user.user_metadata as Record<string, unknown> | undefined);

  if (!pending) return null;

  const donor = await createDonorProfile({
    authUserId,
    name: pending.name,
    email: pending.email,
    phone: pending.phone,
    bloodType: pending.bloodType,
    age: pending.age,
    gender: pending.gender,
    city: pending.city,
    latitude: pending.latitude,
    longitude: pending.longitude,
    notificationPref: pending.notificationPref,
  });
  clearPendingDonor();
  try {
    await clearPendingDonorMetadata();
  } catch {
    /* profile exists even if metadata cleanup fails */
  }
  return donor;
}
