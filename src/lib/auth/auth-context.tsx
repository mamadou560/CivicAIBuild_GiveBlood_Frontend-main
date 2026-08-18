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

import type { Donor } from "@/lib/api/donor";
import {
  getSession,
  onAuthStateChange,
  signOutDonor,
} from "@/lib/supabase/auth";
import {
  bootstrapDonorFromSession,
  fetchDonorForUser,
} from "@/lib/supabase/donor-auth";

type AuthStatus = "initializing" | "unauthenticated" | "authenticated";

interface AuthContextValue {
  donor: Donor | null;
  status: AuthStatus;
  login: (donor: Donor) => void;
  logout: () => Promise<void>;
  refresh: () => Promise<Donor | null>;
  bootstrapSession: () => Promise<Donor | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [donor, setDonor] = useState<Donor | null>(null);
  const [status, setStatus] = useState<AuthStatus>("initializing");

  const syncFromSession = useCallback(async () => {
    const session = await getSession();
    if (!session) {
      setDonor(null);
      setStatus("unauthenticated");
      return null;
    }

    const profile = await bootstrapDonorFromSession(session);
    setDonor(profile);
    setStatus(profile ? "authenticated" : "unauthenticated");
    return profile;
  }, []);

  useEffect(() => {
    let mounted = true;

    void (async () => {
      try {
        await syncFromSession();
      } catch {
        if (mounted) {
          setDonor(null);
          setStatus("unauthenticated");
        }
      }
    })();

    const subscription = onAuthStateChange((_event, session) => {
      if (!mounted) return;
      if (!session) {
        setDonor(null);
        setStatus("unauthenticated");
        return;
      }

      void bootstrapDonorFromSession(session)
        .then((profile) => {
          if (!mounted) return;
          setDonor(profile);
          setStatus(profile ? "authenticated" : "unauthenticated");
        })
        .catch(() => {
          if (!mounted) return;
          setDonor(null);
          setStatus("unauthenticated");
        });
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [syncFromSession]);

  const login = useCallback((nextDonor: Donor) => {
    setDonor(nextDonor);
    setStatus("authenticated");
  }, []);

  const logout = useCallback(async () => {
    try {
      await signOutDonor();
    } catch {
      /* proceed with local sign-out */
    }
    setDonor(null);
    setStatus("unauthenticated");
    try {
      router.replace("/login");
    } catch {
      window.location.replace("/login");
    }
  }, [router]);

  const refresh = useCallback(async (): Promise<Donor | null> => {
    const session = await getSession();
    if (!session) {
      setDonor(null);
      setStatus("unauthenticated");
      return null;
    }

    const profile = await fetchDonorForUser(session.user.id);
    setDonor(profile);
    setStatus(profile ? "authenticated" : "unauthenticated");
    return profile;
  }, []);

  const bootstrapSession = useCallback(async (): Promise<Donor | null> => {
    const session = await getSession();
    if (!session) {
      setDonor(null);
      setStatus("unauthenticated");
      return null;
    }

    const profile = await bootstrapDonorFromSession(session);
    if (profile) {
      setDonor(profile);
      setStatus("authenticated");
    } else {
      setDonor(null);
      setStatus("unauthenticated");
    }
    return profile;
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      donor,
      status,
      login,
      logout,
      refresh,
      bootstrapSession,
    }),
    [donor, status, login, logout, refresh, bootstrapSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within <AuthProvider>");
  return ctx;
}
