"use client";

import { AuthProvider } from "@/lib/auth/auth-context";
import { ServiceWorkerRegistrar } from "@/components/pwa/service-worker-registrar";
import { PwaProvider } from "@/lib/pwa/pwa-context";

/** Donor-only providers — keep hospital routes free of donor auth bootstrap. */
export function DonorProviders({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <PwaProvider>
        <ServiceWorkerRegistrar />
        {children}
      </PwaProvider>
    </AuthProvider>
  );
}
