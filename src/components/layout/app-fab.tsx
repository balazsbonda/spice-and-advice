"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";

export function AppFAB({ className }: { className?: string }) {
  const t = useTranslations("recipes");
  const pathname = usePathname();

  const hidden =
    pathname.startsWith("/recipes/new") ||
    pathname.includes("/edit");

  if (hidden) return null;

  return (
    <Link
      href="/recipes/new"
      className={cn(
        "fixed right-4 z-[38] flex h-14 min-h-[56px] min-w-[56px] items-center justify-center rounded-[var(--radius-fab)] bg-primary px-4 text-primary-foreground shadow-lg shadow-primary/25 ui-transition hover:bg-primary/90 focus-visible:outline focus-visible:ring-4 focus-visible:ring-primary/35 active:scale-[0.98] md:bottom-8 md:right-8",
        "bottom-[calc(4.5rem+env(safe-area-inset-bottom))]",
        className
      )}
      aria-label={t("newRecipe")}
      data-testid="recipe-new-button"
    >
      <Plus className="h-7 w-7" strokeWidth={2.25} aria-hidden />
    </Link>
  );
}
