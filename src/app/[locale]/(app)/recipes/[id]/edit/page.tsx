import { createClient } from "@/lib/supabase/server";
import { notFound, redirect } from "next/navigation";
import { RecipeForm } from "@/components/recipe-form";
import { buildRecipePath, extractRecipeIdFromParam } from "@/lib/recipes/paths";

export default async function EditRecipePage({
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
      created_by,
      recipe_sections(
        title,
        sort_order,
        recipe_ingredients(name, quantity, unit, sort_order),
        recipe_steps(instruction, step_number)
      ),
      recipe_categories(category_id),
      recipe_images(id, storage_path, is_primary)
    `
    )
    .eq("id", id)
    .single();

  if (!recipe) notFound();

  const canonicalParam = buildRecipePath(recipe.id, recipe.title).replace(
    "/recipes/",
    ""
  );
  if (routeParam !== canonicalParam) {
    redirect(`/${locale}/recipes/${canonicalParam}/edit`);
  }

  if (recipe.created_by !== user?.id) {
    redirect(`/${locale}/recipes/${canonicalParam}`);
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

  return (
    <div className="mx-auto max-w-lg px-4 py-6">
      <RecipeForm
        initialData={{
          ...recipe,
          recipe_sections: sortedSections,
        }}
      />
    </div>
  );
}
