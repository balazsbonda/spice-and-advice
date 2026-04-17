"use client";

import { useEffect, useState } from "react";
import { RecipeForm } from "@/components/recipe-form";
import { readImportDraftFromSession } from "@/lib/import-draft";
import type { StoredImportDraft } from "@/lib/import-recipe-types";

export function NewRecipeWithDraft() {
  const [ready, setReady] = useState(false);
  const [draft, setDraft] = useState<StoredImportDraft | null>(null);

  // Session draft is only available in the browser; read once after mount so
  // SSR markup stays stable (avoids hydration mismatch vs. sessionStorage).
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- client-only sessionStorage read */
    setDraft(readImportDraftFromSession());
    setReady(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  if (!ready) {
    return (
      <div
        className="min-h-[12rem] animate-pulse rounded-lg bg-muted/40"
        aria-hidden
      />
    );
  }

  return (
    <RecipeForm
      key={draft ? "import-draft" : "blank"}
      prefillImported={draft?.recipe ?? undefined}
      defaultSourceType={draft?.sourceType}
    />
  );
}
