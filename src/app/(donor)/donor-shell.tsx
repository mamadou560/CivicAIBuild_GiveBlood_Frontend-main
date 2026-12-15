"use client";

import { usePathname } from "next/navigation";

import { BottomTabs } from "@/components/nav/bottom-tabs";
import { cn } from "@/lib/utils";

export function DonorShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isLanding = pathname === "/";

  return (
    <div
      className={cn(
        "relative flex min-h-full w-full flex-col bg-slate-50",
        isLanding && "landing-shell",
      )}
    >
      <main className="relative z-1 w-full flex-1 pb-16">{children}</main>
      <BottomTabs />
    </div>
  );
}
