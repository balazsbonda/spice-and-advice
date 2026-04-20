"use server";

import { createClient } from "@/lib/supabase/server";
import { redirect } from "@/i18n/navigation";
import { getLocale } from "next-intl/server";
import type { RecipeSourceType } from "@/lib/recipe-source-type";
import { downloadAndStoreRecipePrimaryFromUrl } from "@/lib/actions/recipe-photo";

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
  sourceType?: RecipeSourceType;
  /** When set (e.g. URL import), server downloads and stores as primary recipe image. */
  primaryImageUrl?: string | null;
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
      source_type: input.sourceType ?? "manual",
    })
    .select("id")
    .single();

  if (recipeError || !recipe) {
    return { error: recipeError?.message ?? "Failed to create recipe" };
  }

  const sectionError = await insertSections(supabase, recipe.id, input.sections);
  if (sectionError) return { error: sectionError };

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

  const primaryImageUrl = input.primaryImageUrl?.trim();
  if (primaryImageUrl) {
    const imgResult = await downloadAndStoreRecipePrimaryFromUrl(
      supabase,
      user.id,
      recipe.id,
      primaryImageUrl
    );
    if (!imgResult.success) {
      console.warn("[createRecipe] Recipe image import skipped:", imgResult.error);
    }
  }

  const locale = await getLocale();
  redirect({ href: `/recipes/${recipe.id}`, locale });
}

export async function updateRecipe(recipeId: string, input: RecipeInput) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) throw new Error("Not authenticated");

  const { error: recipeError } = await supabase
    .from("recipes")
    .update({
      title: input.title,
      description: input.description || null,
      servings: input.servings,
      prep_time_minutes: input.prepTimeMinutes,
      cook_time_minutes: input.cookTimeMinutes,
      source_url: input.sourceUrl || null,
    })
    .eq("id", recipeId)
    .eq("created_by", user.id);

  if (recipeError) {
    return { error: recipeError.message };
  }

  const { data: oldSections } = await supabase
    .from("recipe_sections")
    .select("id")
    .eq("recipe_id", recipeId);

  if (oldSections && oldSections.length > 0) {
    const sectionIds = oldSections.map((s) => s.id);
    await supabase.from("recipe_ingredients").delete().in("section_id", sectionIds);
    await supabase.from("recipe_steps").delete().in("section_id", sectionIds);
    await supabase.from("recipe_sections").delete().eq("recipe_id", recipeId);
  }

  const sectionError = await insertSections(supabase, recipeId, input.sections);
  if (sectionError) return { error: sectionError };

  await supabase.from("recipe_categories").delete().eq("recipe_id", recipeId);
  if (input.categoryIds.length > 0) {
    const { error: catError } = await supabase
      .from("recipe_categories")
      .insert(
        input.categoryIds.map((catId) => ({
          recipe_id: recipeId,
          category_id: catId,
        }))
      );
    if (catError) return { error: catError.message };
  }

  const locale = await getLocale();
  redirect({ href: `/recipes/${recipeId}`, locale });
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

export async function shareRecipe(recipeId: string, groupId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) throw new Error("Not authenticated");

  const { error } = await supabase.from("recipe_shares").insert({
    recipe_id: recipeId,
    group_id: groupId,
    shared_by: user.id,
  });

  if (error) {
    if (error.code === "23505") return { error: "Already shared" };
    return { error: error.message };
  }
  return { success: true };
}

export async function unshareRecipe(recipeId: string, groupId: string) {
  const supabase = await createClient();

  const { error } = await supabase
    .from("recipe_shares")
    .delete()
    .eq("recipe_id", recipeId)
    .eq("group_id", groupId);

  if (error) return { error: error.message };
  return { success: true };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function insertSections(supabase: any, recipeId: string, sections: SectionInput[]) {
  for (let sIdx = 0; sIdx < sections.length; sIdx++) {
    const section = sections[sIdx];

    const { data: sectionData, error: sectionError } = await supabase
      .from("recipe_sections")
      .insert({
        recipe_id: recipeId,
        title: section.title || null,
        sort_order: sIdx,
      })
      .select("id")
      .single();

    if (sectionError || !sectionData) {
      return sectionError?.message ?? "Failed to create section";
    }

    if (section.ingredients.length > 0) {
      const { error: ingredientError } = await supabase
        .from("recipe_ingredients")
        .insert(
          section.ingredients.map((ing: SectionInput["ingredients"][number], idx: number) => ({
            section_id: sectionData.id,
            name: ing.name,
            quantity: ing.quantity,
            unit: ing.unit || null,
            sort_order: idx,
          }))
        );

      if (ingredientError) return ingredientError.message;
    }

    if (section.steps.length > 0) {
      const { error: stepError } = await supabase
        .from("recipe_steps")
        .insert(
          section.steps.map((step: SectionInput["steps"][number], idx: number) => ({
            section_id: sectionData.id,
            step_number: idx + 1,
            instruction: step.instruction,
          }))
        );

      if (stepError) return stepError.message;
    }
  }
  return null;
}
