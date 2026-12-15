"use client";

import {
  BottomTabs,
  DonorSidebar,
  useDonorNavHidden,
} from "@/components/nav/bottom-tabs";
import { cn } from "@/lib/utils";

export function DonorShell({ children }: { children: React.ReactNode }) {
  const navHidden = useDonorNavHidden();

  return (
    <div
      className={cn(
        "relative flex min-h-full w-full flex-col",
      )}
    >
      <DonorSidebar />
      <main
        className={cn(
          "relative z-1 flex w-full flex-1 flex-col",
          !navHidden && "min-h-dvh pb-28 md:pb-0 md:pl-64",
        )}
      >
        {children}
      </main>
      <BottomTabs />
    </div>
  );
}
