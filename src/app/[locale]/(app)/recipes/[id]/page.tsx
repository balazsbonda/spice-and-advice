import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { RecipeView } from "@/components/recipe-view";
import { redirect } from "@/i18n/navigation";
import { buildRecipePath, extractRecipeIdFromParam } from "@/lib/recipes/paths";

export default async function RecipeDetailPage({
  params,
}: {
  params: Promise<{ id: string; locale: string }>;
}) {
  const { id: routeParam, locale } = await params;
  const id = extractRecipeIdFromParam(routeParam);
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: recipe } = await supabase
    .from("recipes")
    .select(
      `
      id,
      title,
      description,
      servings,
      prep_time_minutes,
      cook_time_minutes,
      source_url,
      source_type,
      created_by,
      created_at,
      recipe_sections(
        id,
        title,
        sort_order,
        recipe_ingredients(id, name, quantity, unit, sort_order),
        recipe_steps(id, step_number, instruction, image_url)
      ),
      recipe_images(id, storage_path, is_primary),
      recipe_categories(category_id, categories(id, name, slug))
    `
    )
    .eq("id", id)
    .single();

  if (!recipe) {
    notFound();
  }

  const canonicalPath = buildRecipePath(recipe.id, recipe.title);
  if (routeParam !== canonicalPath.replace("/recipes/", "")) {
    redirect({ href: canonicalPath, locale });
  }

  const sortedSections = recipe.recipe_sections
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((section) => ({
      ...section,
      recipe_ingredients: section.recipe_ingredients.sort(
        (a, b) => a.sort_order - b.sort_order
      ),
      recipe_steps: section.recipe_steps.sort(
        (a, b) => a.step_number - b.step_number
      ),
    }));

  const isOwner = user?.id === recipe.created_by;

  let shares: Array<{ group_id: string }> = [];
  if (isOwner) {
    const { data } = await supabase
      .from("recipe_shares")
      .select("group_id")
      .eq("recipe_id", id);
    shares = data ?? [];
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-6">
      <RecipeView
        recipe={{
          ...recipe,
          recipe_sections: sortedSections,
        }}
        isOwner={isOwner}
        shares={shares}
      />
    </div>
  );
}
