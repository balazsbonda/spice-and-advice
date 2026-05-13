"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "@/i18n/navigation";
import { getLocale } from "next-intl/server";
import type { RecipeSourceType } from "@/lib/recipe-source-type";
import { downloadAndStoreRecipePrimaryFromUrl } from "@/lib/actions/recipe-photo";
import { buildRecipePath } from "@/lib/recipes/paths";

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

  // Invalidate cached browse pages so the new recipe shows up immediately.
  // Without this, the Next.js full route cache keeps serving the prior render.
  revalidatePath("/recipes");
  revalidatePath(buildRecipePath(recipe.id, input.title));

  const locale = await getLocale();
  redirect({ href: buildRecipePath(recipe.id, input.title), locale });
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
    await Promise.all([
      supabase.from("recipe_ingredients").delete().in("section_id", sectionIds),
      supabase.from("recipe_steps").delete().in("section_id", sectionIds),
      supabase.from("recipe_sections").delete().eq("recipe_id", recipeId),
    ]);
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

  revalidatePath("/recipes");
  revalidatePath(buildRecipePath(recipeId, input.title));

  const locale = await getLocale();
  redirect({ href: buildRecipePath(recipeId, input.title), locale });
}

export async function deleteRecipe(recipeId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Not authenticated" };
  }

  const { error } = await supabase
    .from("recipes")
    .delete()
    .eq("id", recipeId)
    .eq("created_by", user.id);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/recipes");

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
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Not authenticated" };
  }

  const { data: ownerRecipe, error: ownerCheckError } = await supabase
    .from("recipes")
    .select("id")
    .eq("id", recipeId)
    .eq("created_by", user.id)
    .maybeSingle();

  if (ownerCheckError) {
    return { error: ownerCheckError.message };
  }
  if (!ownerRecipe) {
    return { error: "Not allowed" };
  }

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
  if (sections.length === 0) return null;

  const sectionPayload = sections.map((section, sortOrder) => ({
    recipe_id: recipeId,
    title: section.title || null,
    sort_order: sortOrder,
  }));

  const { data: sectionRows, error: sectionError } = await supabase
    .from("recipe_sections")
    .insert(sectionPayload)
    .select("id, sort_order");

  if (sectionError || !sectionRows?.length) {
    return sectionError?.message ?? "Failed to create sections";
  }

  const sectionIdByOrder = new Map<number, string>();
  for (const row of sectionRows as Array<{ id: string; sort_order: number }>) {
    sectionIdByOrder.set(row.sort_order, row.id);
  }

  const ingredientRows: Array<{
    section_id: string;
    name: string;
    quantity: number | null;
    unit: string | null;
    sort_order: number;
  }> = [];
  const stepRows: Array<{
    section_id: string;
    step_number: number;
    instruction: string;
  }> = [];

  sections.forEach((section, sIdx) => {
    const sectionId = sectionIdByOrder.get(sIdx);
    if (!sectionId) return;

    section.ingredients.forEach((ing, idx) => {
      ingredientRows.push({
        section_id: sectionId,
        name: ing.name,
        quantity: ing.quantity,
        unit: ing.unit || null,
        sort_order: idx,
      });
    });
    section.steps.forEach((step, idx) => {
      stepRows.push({
        section_id: sectionId,
        step_number: idx + 1,
        instruction: step.instruction,
      });
    });
  });

  const ops: Array<Promise<{ error: { message: string } | null }>> = [];
  if (ingredientRows.length > 0) {
    ops.push(supabase.from("recipe_ingredients").insert(ingredientRows));
  }
  if (stepRows.length > 0) {
    ops.push(supabase.from("recipe_steps").insert(stepRows));
  }
  if (ops.length > 0) {
    const results = await Promise.all(ops);
    const failed = results.find((result) => result.error);
    if (failed?.error) return failed.error.message;
  }
  return null;
}
