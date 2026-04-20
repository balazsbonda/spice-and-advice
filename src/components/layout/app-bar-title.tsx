"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { usePathname } from "@/i18n/navigation";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function normalizePath(pathname: string | null): string {
  if (!pathname) return "/";
  const p = pathname.replace(/\/$/, "");
  return p === "" ? "/" : p;
}

export function AppBarTitle() {
  const pathname = usePathname();
  const tCommon = useTranslations("common");
  const tRecipes = useTranslations("recipes");
  const tGroups = useTranslations("groups");
  const tProfile = useTranslations("profile");

  const resolved = useMemo(() => {
    const p = normalizePath(pathname);
    const segments = p.split("/").filter(Boolean);

    let headingLevel: "page" | "brandSubtle" = "page";

    if (p === "/recipes") return { title: tRecipes("browseTitle"), headingLevel };
    if (p === "/recipes/new") return { title: tRecipes("newRecipe"), headingLevel };
    if (p === "/recipes/import") return { title: tRecipes("importByLink"), headingLevel };
    if (p === "/recipes/import/handwriting")
      return { title: tRecipes("importHandwritingTitle"), headingLevel };
    if (p === "/recipes/photo") return { title: tRecipes("importByPhoto"), headingLevel };

    if (p.startsWith("/recipes/")) {
      const rest = segments.slice(1);
      if (rest.length >= 2 && rest[1] === "edit" && UUID_RE.test(rest[0])) {
        return { title: tRecipes("editRecipe"), headingLevel };
      }
      if (rest.length === 1 && UUID_RE.test(rest[0])) {
        headingLevel = "brandSubtle";
        return { title: tCommon("appName"), headingLevel };
      }
    }

    if (p === "/groups") return { title: tGroups("title"), headingLevel };
    if (p.startsWith("/groups/join/"))
      return { title: tGroups("joinFromLink"), headingLevel };

    if (p.startsWith("/groups/")) {
      const id = segments[segments.length - 1];
      if (id && UUID_RE.test(id)) {
        headingLevel = "brandSubtle";
        return { title: tCommon("appName"), headingLevel };
      }
    }

    if (p === "/profile") return { title: tProfile("title"), headingLevel };

    return { title: tCommon("appName"), headingLevel };
  }, [pathname, tCommon, tRecipes, tGroups, tProfile]);

  if (resolved.headingLevel === "brandSubtle") {
    return (
      <p className="text-label-large text-on-surface-variant truncate">
        {resolved.title}
      </p>
    );
  }

  return (
    <h1 className="text-title-medium text-on-surface truncate">
      {resolved.title}
    </h1>
  );
}
