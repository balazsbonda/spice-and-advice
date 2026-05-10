"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Link } from "@/i18n/navigation";
import { RecipeShareDialog } from "@/components/recipe-share-dialog";
import { RecipePrimaryPhotoEditor } from "@/components/recipe-primary-photo-editor";
import { deleteRecipe } from "@/lib/actions/recipe";
import { buildRecipeEditPath } from "@/lib/recipes/paths";
import {
  Clock,
  Users,
  Minus,
  Plus,
  ExternalLink,
  Share2,
  Pencil,
  Trash2,
  Loader2,
  Sparkles,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

interface RecipeImprovement {
  summary: string;
  flavor: string[];
  technique: string[];
  substitutions: Array<{ from: string; to: string; reason: string }>;
}

interface RecipeData {
  id: string;
  title: string;
  description: string | null;
  servings: number;
  prep_time_minutes: number | null;
  cook_time_minutes: number | null;
  source_url: string | null;
  source_type: string;
  created_by: string;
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
    categories:
      | { id: string; name: string; slug: string }[]
      | { id: string; name: string; slug: string }
      | null;
  }>;
}

interface RecipeViewProps {
  recipe: RecipeData;
  isOwner: boolean;
  shares: Array<{ group_id: string }>;
}

export function RecipeView({ recipe, isOwner, shares }: RecipeViewProps) {
  const t = useTranslations("recipes");
  const [adjustedServings, setAdjustedServings] = useState(recipe.servings);
  const [showShare, setShowShare] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [improveOpen, setImproveOpen] = useState(false);
  const [improveLoading, setImproveLoading] = useState(false);
  const [improveError, setImproveError] = useState<string | null>(null);
  const [improvement, setImprovement] = useState<RecipeImprovement | null>(null);

  const scaleFactor = adjustedServings / recipe.servings;

  function scaleQuantity(quantity: number | null): string {
    if (quantity === null) return "";
    const scaled = quantity * scaleFactor;
    if (Number.isInteger(scaled)) return scaled.toString();
    return scaled.toFixed(2).replace(/\.?0+$/, "");
  }

  function handleDelete() {
    if (!window.confirm(t("deleteConfirm"))) return;
    startTransition(async () => {
      await deleteRecipe(recipe.id);
    });
  }

  async function handleImproveRecipe() {
    setImproveLoading(true);
    setImproveError(null);
    try {
      const res = await fetch("/api/recipe-improve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipeId: recipe.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setImproveError(data.error || t("improveError"));
        return;
      }
      setImprovement(data.suggestions as RecipeImprovement);
      setImproveOpen(true);
    } catch {
      setImproveError(t("improveError"));
    } finally {
      setImproveLoading(false);
    }
  }

  const primaryImage = recipe.recipe_images.find((img) => img.is_primary);
  const totalTime =
    (recipe.prep_time_minutes ?? 0) + (recipe.cook_time_minutes ?? 0) || null;

  return (
    <div className="space-y-6" data-testid="recipe-detail">
      {isOwner ? (
        <RecipePrimaryPhotoEditor
          recipeId={recipe.id}
          title={recipe.title}
          storagePath={primaryImage?.storage_path ?? null}
        />
      ) : (
        primaryImage && (
          <div className="aspect-video w-full overflow-hidden rounded-xl bg-muted">
            <img
              src={`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/recipe-images/${primaryImage.storage_path}`}
              alt={recipe.title}
              className="h-full w-full object-cover"
            />
          </div>
        )
      )}

      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="text-headline-small text-on-surface">{recipe.title}</h1>
          {recipe.description && (
            <p className="mt-1 text-muted-foreground">{recipe.description}</p>
          )}
        </div>
        {isOwner && (
          <div className="flex gap-1 shrink-0">
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9"
              onClick={() => setShowShare(!showShare)}
              data-testid="recipe-share"
            >
              <Share2 className="h-4 w-4" />
            </Button>
            <Link href={buildRecipeEditPath(recipe.id, recipe.title)}>
              <Button
                variant="ghost"
                size="icon"
                className="h-9 w-9"
                data-testid="recipe-edit"
              >
                <Pencil className="h-4 w-4" />
              </Button>
            </Link>
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9 text-destructive"
              onClick={handleDelete}
              disabled={isPending}
              data-testid="recipe-delete"
            >
              {isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
            </Button>
          </div>
        )}
      </div>

      {showShare && (
        <RecipeShareDialog
          recipeId={recipe.id}
          initialShares={shares}
          onClose={() => setShowShare(false)}
        />
      )}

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

      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Sparkles className="h-4 w-4" />
              {t("improveRecipe")}
            </CardTitle>
            {improvement && (
              <Button
                variant="ghost"
                size="sm"
                className="h-8 shrink-0"
                onClick={() => setImproveOpen((o) => !o)}
              >
                {improveOpen ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </Button>
            )}
          </div>
          <p className="text-xs text-muted-foreground font-normal pt-1">
            {t("improveHint")}
          </p>
        </CardHeader>
        <CardContent className="space-y-3">
          {!improvement ? (
            <Button
              variant="outline"
              className="w-full"
              onClick={handleImproveRecipe}
              disabled={improveLoading}
              data-testid="recipe-improve-trigger"
            >
              {improveLoading ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4 mr-2" />
              )}
              {improveLoading ? t("improveLoading") : t("improveGetSuggestions")}
            </Button>
          ) : (
            <>
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                onClick={handleImproveRecipe}
                disabled={improveLoading}
              >
                {improveLoading ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : null}
                {t("improveRefresh")}
              </Button>
              {improveOpen && (
                <div className="space-y-4 text-sm border-t pt-3">
                  <p className="text-muted-foreground leading-relaxed">
                    {improvement.summary}
                  </p>
                  {improvement.flavor.length > 0 && (
                    <div>
                      <p className="font-medium text-foreground mb-1.5">
                        {t("improveFlavor")}
                      </p>
                      <ul className="list-disc list-inside space-y-1 text-muted-foreground">
                        {improvement.flavor.map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {improvement.technique.length > 0 && (
                    <div>
                      <p className="font-medium text-foreground mb-1.5">
                        {t("improveTechnique")}
                      </p>
                      <ul className="list-disc list-inside space-y-1 text-muted-foreground">
                        {improvement.technique.map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {improvement.substitutions.length > 0 && (
                    <div>
                      <p className="font-medium text-foreground mb-1.5">
                        {t("improveSubstitutions")}
                      </p>
                      <ul className="space-y-2">
                        {improvement.substitutions.map((s, i) => (
                          <li
                            key={i}
                            className="rounded-md border bg-muted/30 px-3 py-2 text-muted-foreground"
                          >
                            <span className="font-medium text-foreground">
                              {s.from}
                            </span>
                            {" → "}
                            <span className="font-medium text-foreground">
                              {s.to}
                            </span>
                            {s.reason ? (
                              <span className="block text-xs mt-1">
                                {s.reason}
                              </span>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
          {improveError && (
            <p className="text-sm text-destructive" role="alert">
              {improveError}
            </p>
          )}
        </CardContent>
      </Card>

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
              data-testid="recipe-servings-minus"
            >
              <Minus className="h-4 w-4" />
            </Button>
            <span
              className="w-8 text-center text-lg font-semibold"
              data-testid="recipe-servings-value"
            >
              {adjustedServings}
            </span>
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              onClick={() => setAdjustedServings((s) => s + 1)}
              data-testid="recipe-servings-plus"
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>
        </CardContent>
      </Card>

      {recipe.recipe_sections.map((section) => (
        <div key={section.id} className="space-y-4">
          {section.title && recipe.recipe_sections.length > 1 && (
            <h2 className="text-lg font-semibold">{section.title}</h2>
          )}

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
