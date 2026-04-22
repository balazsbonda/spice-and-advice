"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { BookOpen, Users, User } from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  { href: "/recipes", icon: BookOpen, labelKey: "nav.recipes" as const },
  { href: "/groups", icon: Users, labelKey: "nav.groups" as const },
  { href: "/profile", icon: User, labelKey: "nav.profile" as const },
] as const;

export function BottomNav() {
  const t = useTranslations();
  const pathname = usePathname();
  const router = useRouter();

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-40 border-t border-outline-variant/80 bg-surface-container-high/95 backdrop-blur-md supports-[backdrop-filter]:bg-surface-container-high/85 safe-area-bottom md:hidden"
      aria-label={t("common.mainNavigation")}
      data-testid="bottom-nav"
    >
      <div className="mx-auto flex h-16 max-w-lg items-center justify-around px-2">
        {navItems.map(({ href, icon: Icon, labelKey }) => {
          const isActive =
            pathname === href || pathname.startsWith(`${href}/`);

          const handlePrefetch = () => router.prefetch(href);

          return (
            <Link
              key={href}
              href={href}
              prefetch
              onTouchStart={handlePrefetch}
              onMouseEnter={handlePrefetch}
              onFocus={handlePrefetch}
              className={cn(
                "ui-transition flex min-h-12 min-w-[4.5rem] flex-col items-center justify-center gap-0.5 rounded-full px-3 py-1.5 text-[11px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                isActive
                  ? "bg-primary-container text-on-primary-container"
                  : "text-on-surface-variant hover:text-on-surface"
              )}
            >
              <Icon
                className={cn(
                  "h-5 w-5 shrink-0",
                  isActive && "text-on-primary-container"
                )}
              />
              <span className="max-w-[4.5rem] truncate leading-tight">
                {t(labelKey)}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
