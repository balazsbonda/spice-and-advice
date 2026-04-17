import type { StoredImportDraft } from "./import-recipe-types";
import { IMPORT_DRAFT_STORAGE_KEY } from "./import-recipe-types";

export function readImportDraftFromSession(): StoredImportDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(IMPORT_DRAFT_STORAGE_KEY);
    if (!raw) return null;
    sessionStorage.removeItem(IMPORT_DRAFT_STORAGE_KEY);
    const parsed = JSON.parse(raw) as StoredImportDraft;
    if (!parsed?.recipe?.title) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeImportDraftToSession(draft: StoredImportDraft): void {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(IMPORT_DRAFT_STORAGE_KEY, JSON.stringify(draft));
}
