/** Persisted on `recipes.source_type` — keep in sync with DB CHECK if any */

export type RecipeSourceType =
  | "manual"
  | "url_import"
  | "photo_import"
  | "handwriting_import";
