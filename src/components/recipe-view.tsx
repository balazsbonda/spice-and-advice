"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Clock, Users, Minus, Plus, ExternalLink } from "lucide-react";

interface RecipeData {
  id: string;
  title: string;
  description: string | null;
  servings: number;
  prep_time_minutes: number | null;
  cook_time_minutes: number | null;
  source_url: string | null;
  source_type: string;
  recipe_sections: Array<{
    id: string;
    title: string | null;
    sort_order: number;
    recipe_ingredients: Array<{
      id: string;
      name: string;
      quantity: number | null;
      unit: string | null;
      sort_order: number;
    }>;
    recipe_steps: Array<{
      id: string;
      step_number: number;
      instruction: string;
      image_url: string | null;
    }>;
  }>;
  recipe_images: Array<{
    id: string;
    storage_path: string;
    is_primary: boolean;
  }>;
  recipe_categories: Array<{
    category_id: string;
    categories: { id: string; name: string; slug: string }[] | { id: string; name: string; slug: string } | null;
  }>;
}

export function RecipeView({ recipe }: { recipe: RecipeData }) {
  const t = useTranslations("recipes");
  const [adjustedServings, setAdjustedServings] = useState(recipe.servings);

  const scaleFactor = adjustedServings / recipe.servings;

  function scaleQuantity(quantity: number | null): string {
    if (quantity === null) return "";
    const scaled = quantity * scaleFactor;
    if (Number.isInteger(scaled)) return scaled.toString();
    return scaled.toFixed(2).replace(/\.?0+$/, "");
  }

  const primaryImage = recipe.recipe_images.find((img) => img.is_primary);
  const totalTime =
    (recipe.prep_time_minutes ?? 0) + (recipe.cook_time_minutes ?? 0) || null;

  return (
    <div className="space-y-6">
      {primaryImage && (
        <div className="aspect-video w-full overflow-hidden rounded-xl bg-muted">
          <img
            src={`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/recipe-images/${primaryImage.storage_path}`}
            alt={recipe.title}
            className="h-full w-full object-cover"
          />
        </div>
      )}

      <div>
        <h1 className="text-2xl font-bold">{recipe.title}</h1>
        {recipe.description && (
          <p className="mt-1 text-muted-foreground">{recipe.description}</p>
        )}
      </div>

      {/* Meta info */}
      <div className="flex items-center gap-4 text-sm text-muted-foreground">
        {totalTime && (
          <span className="flex items-center gap-1.5">
            <Clock className="h-4 w-4" />
            {recipe.prep_time_minutes && (
              <span>
                {t("prepTime")} {recipe.prep_time_minutes} {t("minutes")}
              </span>
            )}
            {recipe.prep_time_minutes && recipe.cook_time_minutes && (
              <span>·</span>
            )}
            {recipe.cook_time_minutes && (
              <span>
                {t("cookTime")} {recipe.cook_time_minutes} {t("minutes")}
              </span>
            )}
          </span>
        )}
      </div>

      {/* Categories */}
      {recipe.recipe_categories.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {recipe.recipe_categories.map((rc) => {
            const cat = Array.isArray(rc.categories)
              ? rc.categories[0]
              : rc.categories;
            return (
              cat && (
                <span
                  key={rc.category_id}
                  className="rounded-full bg-secondary px-3 py-1 text-xs text-secondary-foreground"
                >
                  {cat.name}
                </span>
              )
            );
          })}
        </div>
      )}

      {/* Portion scaling */}
      <Card>
        <CardContent className="flex items-center justify-between py-3">
          <span className="flex items-center gap-2 text-sm font-medium">
            <Users className="h-4 w-4" />
            {t("servings")}
          </span>
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              onClick={() =>
                setAdjustedServings((s) => Math.max(1, s - 1))
              }
              disabled={adjustedServings <= 1}
            >
              <Minus className="h-4 w-4" />
            </Button>
            <span className="w-8 text-center text-lg font-semibold">
              {adjustedServings}
            </span>
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              onClick={() => setAdjustedServings((s) => s + 1)}
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Sections */}
      {recipe.recipe_sections.map((section) => (
        <div key={section.id} className="space-y-4">
          {section.title && recipe.recipe_sections.length > 1 && (
            <h2 className="text-lg font-semibold">{section.title}</h2>
          )}

          {/* Ingredients */}
          {section.recipe_ingredients.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">
                  {t("ingredients")}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1.5">
                {section.recipe_ingredients.map((ing) => (
                  <div
                    key={ing.id}
                    className="flex items-baseline gap-2 text-sm"
                  >
                    <span className="font-medium min-w-[3rem] text-right">
                      {scaleQuantity(ing.quantity)}
                      {ing.unit && ` ${ing.unit}`}
                    </span>
                    <span>{ing.name}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Steps */}
          {section.recipe_steps.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">{t("steps")}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {section.recipe_steps.map((step) => (
                  <div key={step.id} className="flex gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-medium">
                      {step.step_number}
                    </span>
                    <p className="text-sm leading-relaxed pt-0.5">
                      {step.instruction}
                    </p>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {section.sort_order < recipe.recipe_sections.length - 1 && (
            <Separator />
          )}
        </div>
      ))}

      {/* Source link */}
      {recipe.source_url && (
        <a
          href={recipe.source_url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <ExternalLink className="h-4 w-4" />
          {t("source")}
        </a>
      )}
    </div>
  );
}
