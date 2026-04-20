"use client";

import type { ReactNode } from "react";
import { AppBar } from "@/components/layout/app-bar";
import { AppFAB } from "@/components/layout/app-fab";
import { BottomNav } from "@/components/bottom-nav";
import { NavRail } from "@/components/layout/nav-rail";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-[100dvh] flex-col bg-background md:flex-row">
      <aside className="relative z-30 hidden md:sticky md:top-0 md:flex md:h-[100dvh] md:self-start">
        <NavRail />
      </aside>
      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
        <AppBar className="md:border-l-0" />
        <div className="flex-1 pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-0">
          {children}
        </div>
        <AppFAB className="md:flex" />
        <BottomNav />
      </div>
    </div>
  );
}
