"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useRouter } from "next/navigation";

import {
  bootstrapAdminFromSession,
  fetchAdminForUser,
  getAdminSession,
  onAdminAuthStateChange,
  signOutAdmin,
  type AdminProfile,
} from "@/lib/supabase/admin-auth";

export type Admin = AdminProfile;

type AdminAuthStatus = "initializing" | "unauthenticated" | "authenticated";

interface AdminAuthContextValue {
  admin: Admin | null;
  status: AdminAuthStatus;
  canWrite: boolean;
  login: (admin: Admin) => void;
  logout: () => Promise<void>;
  refresh: () => Promise<Admin | null>;
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

export function AdminAuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [admin, setAdmin] = useState<Admin | null>(null);
  const [status, setStatus] = useState<AdminAuthStatus>("initializing");

  useEffect(() => {
    let mounted = true;

    const subscription = onAdminAuthStateChange((_event, session) => {
      if (!mounted) return;
      if (!session) {
        setAdmin(null);
        setStatus("unauthenticated");
        return;
      }

      void bootstrapAdminFromSession(session)
        .then((profile) => {
          if (!mounted) return;
          setAdmin(profile);
          setStatus(profile ? "authenticated" : "unauthenticated");
        })
        .catch(() => {
          if (!mounted) return;
          setAdmin(null);
          setStatus("unauthenticated");
        });
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const login = useCallback((next: Admin) => {
    setAdmin(next);
    setStatus("authenticated");
  }, []);

  const logout = useCallback(async () => {
    try {
      await signOutAdmin();
    } catch {
      /* local clear anyway */
    }
    setAdmin(null);
    setStatus("unauthenticated");
    router.replace("/admin/login");
  }, [router]);

  const refresh = useCallback(async (): Promise<Admin | null> => {
    const session = await getAdminSession();
    if (!session) {
      setAdmin(null);
      setStatus("unauthenticated");
      return null;
    }

    const profile = await fetchAdminForUser(session.user.id);
    setAdmin(profile);
    setStatus(profile ? "authenticated" : "unauthenticated");
    return profile;
  }, []);

  const value = useMemo<AdminAuthContextValue>(
    () => ({
      admin,
      status,
      canWrite: admin?.role === "super_admin",
      login,
      logout,
      refresh,
    }),
    [admin, status, login, logout, refresh],
  );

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
