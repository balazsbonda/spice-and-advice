import { createClient } from "@/lib/supabase/server";
import { RecipeBrowse } from "@/components/recipe-browse";
import { dedupRecipesById, type BrowseRecipe } from "@/lib/recipe-browse-filter";

export default async function RecipesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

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
    .order("updated_at", { ascending: false });

  const recipes = dedupRecipesById((raw ?? []) as BrowseRecipe[]);

  return (
    <RecipeBrowse recipes={recipes} currentUserId={user!.id} />
  );
}
