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
  bootstrapStaffFromSession,
  fetchStaffForUser,
  getStaffSession,
  onStaffAuthStateChange,
  signOutStaff,
  type StaffProfile,
} from "@/lib/supabase/staff-auth";

type StaffAuthStatus = "initializing" | "unauthenticated" | "authenticated";

interface StaffAuthContextValue {
  staff: StaffProfile | null;
  status: StaffAuthStatus;
  login: (staff: StaffProfile) => void;
  logout: () => Promise<void>;
  refresh: () => Promise<StaffProfile | null>;
  bootstrapSession: () => Promise<StaffProfile | null>;
}

const StaffAuthContext = createContext<StaffAuthContextValue | null>(null);

export function StaffAuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [staff, setStaff] = useState<StaffProfile | null>(null);
  const [status, setStatus] = useState<StaffAuthStatus>("initializing");

  const syncFromSession = useCallback(async () => {
    const session = await getStaffSession();
    if (!session) {
      setStaff(null);
      setStatus("unauthenticated");
      return null;
    }

    const profile = await bootstrapStaffFromSession(session);
    setStaff(profile);
    setStatus(profile ? "authenticated" : "unauthenticated");
    return profile;
  }, []);

  useEffect(() => {
    let mounted = true;

    // Prefer onAuthStateChange alone — it emits INITIAL_SESSION, so a separate
    // getSession() bootstrap would double-fetch the staff profile on every load.
    const subscription = onStaffAuthStateChange((_event, session) => {
      if (!mounted) return;
      if (!session) {
        setStaff(null);
        setStatus("unauthenticated");
        return;
      }

      void bootstrapStaffFromSession(session)
        .then((profile) => {
          if (!mounted) return;
          setStaff(profile);
          setStatus(profile ? "authenticated" : "unauthenticated");
        })
        .catch(() => {
          if (!mounted) return;
          setStaff(null);
          setStatus("unauthenticated");
        });
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const login = useCallback((next: StaffProfile) => {
    setStaff(next);
    setStatus("authenticated");
  }, []);

  const logout = useCallback(async () => {
    try {
      await signOutStaff();
    } catch {
      /* local clear anyway */
    }
    setStaff(null);
    setStatus("unauthenticated");
    router.replace("/hospital/login");
  }, [router]);

  const refresh = useCallback(async (): Promise<StaffProfile | null> => {
    const session = await getStaffSession();
    if (!session) {
      setStaff(null);
      setStatus("unauthenticated");
      return null;
    }

    const profile = await fetchStaffForUser(session.user.id);
    setStaff(profile);
    setStatus(profile ? "authenticated" : "unauthenticated");
    return profile;
  }, []);

  const bootstrapSession = useCallback(async (): Promise<StaffProfile | null> => {
    return syncFromSession();
  }, [syncFromSession]);

  const value = useMemo<StaffAuthContextValue>(
    () => ({
      staff,
      status,
      login,
      logout,
      refresh,
      bootstrapSession,
    }),
    [staff, status, login, logout, refresh, bootstrapSession],
  );

  return (
    <StaffAuthContext.Provider value={value}>{children}</StaffAuthContext.Provider>
  );
}

export function useStaffAuth(): StaffAuthContextValue {
  const ctx = useContext(StaffAuthContext);
  if (!ctx) {
    throw new Error("useStaffAuth must be used within <StaffAuthProvider>");
  }
  return ctx;
}
