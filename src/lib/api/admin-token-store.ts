import type { components } from "@/lib/api/types";

export type Admin = components["schemas"]["Admin"];

export const ADMIN_TOKEN_STORAGE_KEY = "giveblood.admin.token";
export const ADMIN_PROFILE_STORAGE_KEY = "giveblood.admin.profile";

let inMemoryToken: string | null = null;
let inMemoryAdmin: Admin | null = null;
let listeners: Array<() => void> = [];

function readSession(key: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeSession(key: string, value: string | null) {
  if (typeof window === "undefined") return;
  try {
    if (value) {
      window.sessionStorage.setItem(key, value);
    } else {
      window.sessionStorage.removeItem(key);
    }
  } catch {
    /* storage unavailable */
  }
}

function notify() {
  for (const listener of listeners) listener();
}

export function getAdminToken(): string | null {
  if (inMemoryToken) return inMemoryToken;
  const fromSession = readSession(ADMIN_TOKEN_STORAGE_KEY);
  if (fromSession) inMemoryToken = fromSession;
  return inMemoryToken;
}

export function setAdminToken(token: string | null): void {
  inMemoryToken = token;
  writeSession(ADMIN_TOKEN_STORAGE_KEY, token);
  notify();
}

export function getAdminProfile(): Admin | null {
  if (inMemoryAdmin) return inMemoryAdmin;
  const raw = readSession(ADMIN_PROFILE_STORAGE_KEY);
  if (!raw) return null;
  try {
    inMemoryAdmin = JSON.parse(raw) as Admin;
    return inMemoryAdmin;
  } catch {
    return null;
  }
}

export function setAdminProfile(admin: Admin | null): void {
  inMemoryAdmin = admin;
  writeSession(
    ADMIN_PROFILE_STORAGE_KEY,
    admin ? JSON.stringify(admin) : null,
  );
  notify();
}

export function clearAdminSession(): void {
  inMemoryToken = null;
  inMemoryAdmin = null;
  writeSession(ADMIN_TOKEN_STORAGE_KEY, null);
  writeSession(ADMIN_PROFILE_STORAGE_KEY, null);
  notify();
}

export function subscribeToAdminSession(listener: () => void): () => void {
  listeners.push(listener);
  return () => {
    listeners = listeners.filter((l) => l !== listener);
  };
}
