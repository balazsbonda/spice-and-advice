import { createClient } from "@/lib/supabase/server";
import {
  dedupRecipesById,
  type BrowseRecipe,
} from "@/lib/recipe-browse-filter";

/**
 * Loads the recipe browse list for the current user. Kept as a thin helper so
 * callers share the same Supabase query shape and dedup behavior.
 *
 * NOTE: Supabase query results are not cached here because RLS-scoped data
 * changes per user + per write. Revalidation is driven by `revalidatePath`
 * after create/update/delete actions on recipes.
 */
export async function fetchBrowseRecipes(): Promise<BrowseRecipe[]> {
  const pageSize = 24;
  const page = 1;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  const supabase = await createClient();

  const { data: raw } = await supabase
    .from("recipes")
    .select(
      `
      id,
      title,
      description,
      servings,
      prep_time_minutes,
      cook_time_minutes,
      created_by,
      updated_at,
      recipe_images(storage_path, is_primary),
      recipe_categories(category_id, categories(id, name, slug))
    `
    )
    .order("updated_at", { ascending: false })
    .range(from, to);

  return dedupRecipesById((raw ?? []) as BrowseRecipe[]);
}

export async function fetchBrowseRecipesPage(opts?: {
  page?: number;
  pageSize?: number;
}): Promise<{
  recipes: BrowseRecipe[];
  page: number;
  pageSize: number;
  totalCount: number;
}> {
  const supabase = await createClient();
  const pageSize = Math.min(50, Math.max(1, opts?.pageSize ?? 24));
  const page = Math.max(1, opts?.page ?? 1);
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  const { data: raw, count } = await supabase
    .from("recipes")
    .select(
      `
      id,
      title,
      description,
      servings,
      prep_time_minutes,
      cook_time_minutes,
      created_by,
      updated_at,
      recipe_images(storage_path, is_primary),
      recipe_categories(category_id, categories(id, name, slug))
    `
      ,
      { count: "exact" }
    )
    .order("updated_at", { ascending: false })
    .range(from, to);

  return {
    recipes: dedupRecipesById((raw ?? []) as BrowseRecipe[]),
    page,
    pageSize,
    totalCount: count ?? 0,
  };
}
