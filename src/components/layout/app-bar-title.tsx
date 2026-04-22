"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { useCommonBrandCopy } from "@/i18n/use-common-brand";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function normalizePath(pathname: string | null): string {
  if (!pathname) return "/";
  const p = pathname.replace(/\/$/, "");
  return p === "" ? "/" : p;
}

/** Secondary line under the Spice & Advice lockup (page / section context). */
export function AppBarTitle() {
  const pathname = usePathname();
  const { appName: appNameDisplay, tagline } = useCommonBrandCopy();
  const tRecipes = useTranslations("recipes");
  const tGroups = useTranslations("groups");
  const tProfile = useTranslations("profile");

  const contextTitle = useMemo(() => {
    const p = normalizePath(pathname);
    const segments = p.split("/").filter(Boolean);

    if (p === "/recipes") return null;

    if (p === "/recipes/new") return tRecipes("newRecipe");
    if (p === "/recipes/import") return tRecipes("importByLink");
    if (p === "/recipes/import/handwriting")
      return tRecipes("importHandwritingTitle");
    if (p === "/recipes/photo") return tRecipes("importByPhoto");

    if (p.startsWith("/recipes/")) {
      const rest = segments.slice(1);
      if (rest.length >= 2 && rest[1] === "edit" && UUID_RE.test(rest[0])) {
        return tRecipes("editRecipe");
      }
      if (rest.length === 1 && UUID_RE.test(rest[0])) {
        return null;
      }
    }

    if (p === "/groups") return tGroups("title");
    if (p.startsWith("/groups/join/")) return tGroups("joinFromLink");

    if (p.startsWith("/groups/")) {
      const id = segments[segments.length - 1];
      if (id && UUID_RE.test(id)) {
        return null;
      }
    }

    if (p === "/profile") return tProfile("title");

    return null;
  }, [pathname, tRecipes, tGroups, tProfile]);

  return (
    <div className="min-w-0 flex-1">
      <Link
        href="/recipes"
        className="block rounded-md outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-primary/40"
      >
        <span className="block font-semibold tracking-tight text-on-surface text-title-large leading-[1.15]">
          {appNameDisplay}
        </span>
        <span className="mt-0.5 block max-w-[min(100%,20rem)] text-body-small leading-snug text-on-surface-variant">
          {tagline}
        </span>
      </Link>
      {contextTitle ? (
        <p className="mt-1 truncate text-label-medium text-on-surface-variant/95">
          {contextTitle}
        </p>
      ) : null}
    </div>
  );
}
