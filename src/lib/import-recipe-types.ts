/** Shared types for URL / photo / handwriting recipe import flows */

import type { RecipeSourceType } from "./recipe-source-type";

export interface ImportedRecipePayload {
  title: string;
  description: string;
  servings: number;
  prepTimeMinutes: number | null;
  cookTimeMinutes: number | null;
  sourceUrl: string;
  sections: Array<{
    title: string | null;
    ingredients: Array<{ name: string; quantity: number | null; unit: string }>;
    steps: Array<{ instruction: string }>;
  }>;
}

export type ImportPhotoMode = "handwriting" | "printed";

export interface ImportPhotoApiResponse {
  recipe: ImportedRecipePayload;
  parsingNotes: string[];
  rawTranscript: string | null;
  fieldConfidence: Record<string, string> | null;
}

export const IMPORT_DRAFT_STORAGE_KEY = "spice_recipe_import_draft";

export interface StoredImportDraft {
  recipe: ImportedRecipePayload;
  sourceType?: RecipeSourceType;
  parsingNotes?: string[];
}
