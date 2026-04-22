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

export function NavRail() {
  const t = useTranslations();
  const pathname = usePathname();
  const router = useRouter();

  return (
    <nav
      className="flex h-full min-h-0 w-[72px] shrink-0 flex-col items-center gap-1 border-r border-outline-variant/80 bg-surface-container-high/90 py-3"
      aria-label={t("common.mainNavigation")}
    >
      {navItems.map(({ href, icon: Icon, labelKey }) => {
        const isActive = pathname === href || pathname.startsWith(`${href}/`);
        const handlePrefetch = () => router.prefetch(href);
        return (
          <Link
            key={href}
            href={href}
            prefetch
            onMouseEnter={handlePrefetch}
            onFocus={handlePrefetch}
            title={t(labelKey)}
            className={cn(
              "ui-transition flex h-12 w-12 flex-col items-center justify-center rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
              isActive
                ? "bg-primary-container text-on-primary-container shadow-sm"
                : "text-on-surface-variant hover:bg-surface-container"
            )}
          >
            <Icon className="h-6 w-6 shrink-0" aria-hidden />
            <span className="sr-only">{t(labelKey)}</span>
          </Link>
        );
      })}
    </nav>
  );
}
