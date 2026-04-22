"use client";

import { AppBarTitle } from "@/components/layout/app-bar-title";
import { cn } from "@/lib/utils";

export function AppBar({ className }: { className?: string }) {
  return (
    <header
      className={cn(
        "sticky top-0 z-40 flex min-h-14 shrink-0 items-start border-b border-outline-variant/70 bg-surface-container-high/95 px-4 py-2.5 backdrop-blur-md supports-[backdrop-filter]:bg-surface-container-high/85",
        className
      )}
      data-testid="app-bar"
    >
      <div className="flex min-w-0 flex-1 items-start pt-0.5">
        <AppBarTitle />
      </div>
    </header>
  );
}
