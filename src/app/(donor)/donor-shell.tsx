"use client";

import { usePathname } from "next/navigation";

import {
  BottomTabs,
  DonorSidebar,
  useDonorNavHidden,
} from "@/components/nav/bottom-tabs";
import { cn } from "@/lib/utils";

export function DonorShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isLanding = pathname === "/";
  const navHidden = useDonorNavHidden();

  return (
    <div
      className={cn(
        "relative flex min-h-full w-full flex-col",
        isLanding && "landing-shell",
      )}
    >
      <DonorSidebar />
      <main
        className={cn(
          "relative z-1 w-full flex-1",
          !navHidden && "pb-28 md:pb-8 md:pl-[17.5rem]",
        )}
      >
        {children}
      </main>
      <BottomTabs />
    </div>
  );
}
