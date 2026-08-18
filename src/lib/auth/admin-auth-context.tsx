"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
} from "react";
import { useRouter } from "next/navigation";

import { logoutAdmin, type Admin } from "@/lib/api/admin";
import {
  getAdminProfile,
  getAdminToken,
  setAdminProfile,
  setAdminToken,
  subscribeToAdminSession,
} from "@/lib/api/admin-token-store";

type AdminAuthStatus = "unauthenticated" | "authenticated";

interface AdminAuthContextValue {
  admin: Admin | null;
  token: string | null;
  status: AdminAuthStatus;
  login: (admin: Admin, token: string) => void;
  logout: () => Promise<void>;
  refresh: () => Promise<Admin | null>;
}

interface AdminSessionSnapshot {
  token: string | null;
  admin: Admin | null;
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

const SERVER_SNAPSHOT: AdminSessionSnapshot = { token: null, admin: null };

let cachedSnapshot: AdminSessionSnapshot = SERVER_SNAPSHOT;

function getAdminSessionSnapshot(): AdminSessionSnapshot {
  const token = getAdminToken();
  const admin = getAdminProfile();
  const nextToken = token && admin ? token : null;
  const nextAdmin = token && admin ? admin : null;

  if (
    cachedSnapshot.token === nextToken &&
    cachedSnapshot.admin === nextAdmin
  ) {
    return cachedSnapshot;
  }

  cachedSnapshot = { token: nextToken, admin: nextAdmin };
  return cachedSnapshot;
}

function getServerSessionSnapshot(): AdminSessionSnapshot {
  return SERVER_SNAPSHOT;
}

export function AdminAuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const session = useSyncExternalStore(
    subscribeToAdminSession,
    getAdminSessionSnapshot,
    getServerSessionSnapshot,
  );

  const login = useCallback((next: Admin, nextToken: string) => {
    setAdminToken(nextToken);
    setAdminProfile(next);
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutAdmin();
    } catch {
      setAdminToken(null);
      setAdminProfile(null);
    }
    router.replace("/admin/login");
  }, [router]);

  const refresh = useCallback(async (): Promise<Admin | null> => {
    return getAdminSessionSnapshot().admin;
  }, []);

  const value = useMemo<AdminAuthContextValue>(() => {
    const authenticated = Boolean(session.token && session.admin);
    return {
      admin: session.admin,
      token: session.token,
      status: authenticated ? "authenticated" : "unauthenticated",
      login,
      logout,
      refresh,
    };
  }, [session.admin, session.token, login, logout, refresh]);

  return (
    <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>
  );
}

export function useAdminAuth(): AdminAuthContextValue {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error("useAdminAuth must be used within <AdminAuthProvider>");
  }
  return ctx;
}
