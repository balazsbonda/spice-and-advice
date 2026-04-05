"use server";

import { createClient } from "@/lib/supabase/server";
import { redirect } from "@/i18n/navigation";
import { getLocale } from "next-intl/server";

interface SectionInput {
  title: string | null;
  ingredients: Array<{
    name: string;
    quantity: number | null;
    unit: string;
  }>;
  steps: Array<{
    instruction: string;
  }>;
}

interface RecipeInput {
  title: string;
  description: string;
  servings: number;
  prepTimeMinutes: number | null;
  cookTimeMinutes: number | null;
  sourceUrl: string;
  sections: SectionInput[];
  categoryIds: string[];
}

export async function createRecipe(input: RecipeInput) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Not authenticated");
  }

  const { data: recipe, error: recipeError } = await supabase
    .from("recipes")
    .insert({
      created_by: user.id,
      title: input.title,
      description: input.description || null,
      servings: input.servings,
      prep_time_minutes: input.prepTimeMinutes,
      cook_time_minutes: input.cookTimeMinutes,
      source_url: input.sourceUrl || null,
    })
    .select("id")
    .single();

  if (recipeError || !recipe) {
    return { error: recipeError?.message ?? "Failed to create recipe" };
  }

  for (let sIdx = 0; sIdx < input.sections.length; sIdx++) {
    const section = input.sections[sIdx];

    const { data: sectionData, error: sectionError } = await supabase
      .from("recipe_sections")
      .insert({
        recipe_id: recipe.id,
        title: section.title || null,
        sort_order: sIdx,
      })
      .select("id")
      .single();

    if (sectionError || !sectionData) {
      return { error: sectionError?.message ?? "Failed to create section" };
    }

    if (section.ingredients.length > 0) {
      const { error: ingredientError } = await supabase
        .from("recipe_ingredients")
        .insert(
          section.ingredients.map((ing, idx) => ({
            section_id: sectionData.id,
            name: ing.name,
            quantity: ing.quantity,
            unit: ing.unit || null,
            sort_order: idx,
          }))
        );

      if (ingredientError) {
        return { error: ingredientError.message };
      }
    }

    if (section.steps.length > 0) {
      const { error: stepError } = await supabase
        .from("recipe_steps")
        .insert(
          section.steps.map((step, idx) => ({
            section_id: sectionData.id,
            step_number: idx + 1,
            instruction: step.instruction,
          }))
        );

      if (stepError) {
        return { error: stepError.message };
      }
    }
  }

  if (input.categoryIds.length > 0) {
    const { error: catError } = await supabase
      .from("recipe_categories")
      .insert(
        input.categoryIds.map((catId) => ({
          recipe_id: recipe.id,
          category_id: catId,
        }))
      );

    if (catError) {
      return { error: catError.message };
    }
  }

  const locale = await getLocale();
  redirect({ href: `/recipes/${recipe.id}`, locale });
}

export async function deleteRecipe(recipeId: string) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("recipes")
    .delete()
    .eq("id", recipeId);

  if (error) {
    return { error: error.message };
  }

  const locale = await getLocale();
  redirect({ href: "/recipes", locale });
}
