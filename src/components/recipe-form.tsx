"use client";

import { useState, useEffect, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { createRecipe, updateRecipe } from "@/lib/actions/recipe";
import { createClient } from "@/lib/supabase/client";
import type { ImportedRecipePayload } from "@/lib/import-recipe-types";
import type { RecipeSourceType } from "@/lib/recipe-source-type";
import {
  Plus,
  Trash2,
  Loader2,
  GripVertical,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { RecipePrimaryPhotoEditor } from "@/components/recipe-primary-photo-editor";

interface Ingredient {
  name: string;
  quantity: string;
  unit: string;
}

interface Step {
  instruction: string;
}

interface Section {
  title: string;
  ingredients: Ingredient[];
  steps: Step[];
  collapsed: boolean;
}

interface Category {
  id: string;
  name: string;
  slug: string;
}

export interface RecipeFormData {
  id: string;
  title: string;
  description: string | null;
  servings: number;
  prep_time_minutes: number | null;
  cook_time_minutes: number | null;
  source_url: string | null;
  recipe_sections: Array<{
    title: string | null;
    recipe_ingredients: Array<{
      name: string;
      quantity: number | null;
      unit: string | null;
    }>;
    recipe_steps: Array<{
      instruction: string;
    }>;
  }>;
  recipe_categories: Array<{
    category_id: string;
  }>;
  recipe_images?: Array<{
    id: string;
    storage_path: string;
    is_primary: boolean;
  }>;
}

interface RecipeFormProps {
  initialData?: RecipeFormData;
  /** Prefill fields for a new recipe (e.g. after import “Edit before save”). */
  prefillImported?: ImportedRecipePayload | null;
  /** Persisted as `recipes.source_type` when creating from import draft. */
  defaultSourceType?: RecipeSourceType;
}

function mapImportToSections(recipe: ImportedRecipePayload): Section[] {
  return recipe.sections.map((s) => ({
    title: s.title ?? "",
    ingredients:
      s.ingredients.length > 0
        ? s.ingredients.map((ing) => ({
            name: ing.name,
            quantity: ing.quantity != null ? String(ing.quantity) : "",
            unit: ing.unit ?? "",
          }))
        : [{ name: "", quantity: "", unit: "" }],
    steps:
      s.steps.length > 0
        ? s.steps.map((st) => ({ instruction: st.instruction }))
        : [{ instruction: "" }],
    collapsed: false,
  }));
}

export function RecipeForm({
  initialData,
  prefillImported,
  defaultSourceType,
}: RecipeFormProps) {
  const t = useTranslations();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<string[]>(
    initialData?.recipe_categories.map((rc) => rc.category_id) ?? []
  );

  const [title, setTitle] = useState(
    () => initialData?.title ?? prefillImported?.title ?? ""
  );
  const [description, setDescription] = useState(
    () => initialData?.description ?? prefillImported?.description ?? ""
  );
  const [servings, setServings] = useState(
    () =>
      initialData?.servings?.toString() ??
      prefillImported?.servings?.toString() ??
      "4"
  );
  const [prepTime, setPrepTime] = useState(
    () =>
      initialData?.prep_time_minutes != null
        ? String(initialData.prep_time_minutes)
        : prefillImported?.prepTimeMinutes != null
          ? String(prefillImported.prepTimeMinutes)
          : ""
  );
  const [cookTime, setCookTime] = useState(
    () =>
      initialData?.cook_time_minutes != null
        ? String(initialData.cook_time_minutes)
        : prefillImported?.cookTimeMinutes != null
          ? String(prefillImported.cookTimeMinutes)
          : ""
  );
  const [sourceUrl, setSourceUrl] = useState(
    () => initialData?.source_url ?? prefillImported?.sourceUrl ?? ""
  );

  const [sections, setSections] = useState<Section[]>(() => {
    if (initialData?.recipe_sections) {
      return initialData.recipe_sections.map((s) => ({
        title: s.title ?? "",
        ingredients:
          s.recipe_ingredients.length > 0
            ? s.recipe_ingredients.map((ing) => ({
                name: ing.name,
                quantity: ing.quantity?.toString() ?? "",
                unit: ing.unit ?? "",
              }))
            : [{ name: "", quantity: "", unit: "" }],
        steps:
          s.recipe_steps.length > 0
            ? s.recipe_steps.map((st) => ({ instruction: st.instruction }))
            : [{ instruction: "" }],
        collapsed: false,
      }));
    }
    if (prefillImported?.sections?.length) {
      return mapImportToSections(prefillImported);
    }
    return [
      {
        title: "",
        ingredients: [{ name: "", quantity: "", unit: "" }],
        steps: [{ instruction: "" }],
        collapsed: false,
      },
    ];
  });

  useEffect(() => {
    const supabase = createClient();
    supabase
      .from("categories")
      .select("id, name, slug")
      .order("name")
      .then(({ data }) => {
        if (data) setCategories(data);
      });
  }, []);

  function addSection() {
    setSections((prev) => [
      ...prev,
      {
        title: "",
        ingredients: [{ name: "", quantity: "", unit: "" }],
        steps: [{ instruction: "" }],
        collapsed: false,
      },
    ]);
  }

  function removeSection(sIdx: number) {
    setSections((prev) => prev.filter((_, i) => i !== sIdx));
  }

  function updateSection(sIdx: number, field: keyof Section, value: unknown) {
    setSections((prev) =>
      prev.map((s, i) => (i === sIdx ? { ...s, [field]: value } : s))
    );
  }

  function addIngredient(sIdx: number) {
    setSections((prev) =>
      prev.map((s, i) =>
        i === sIdx
          ? {
              ...s,
              ingredients: [
                ...s.ingredients,
                { name: "", quantity: "", unit: "" },
              ],
            }
          : s
      )
    );
  }

  function removeIngredient(sIdx: number, iIdx: number) {
    setSections((prev) =>
      prev.map((s, i) =>
        i === sIdx
          ? { ...s, ingredients: s.ingredients.filter((_, j) => j !== iIdx) }
          : s
      )
    );
  }

  function updateIngredient(
    sIdx: number,
    iIdx: number,
    field: keyof Ingredient,
    value: string
  ) {
    setSections((prev) =>
      prev.map((s, i) =>
        i === sIdx
          ? {
              ...s,
              ingredients: s.ingredients.map((ing, j) =>
                j === iIdx ? { ...ing, [field]: value } : ing
              ),
            }
          : s
      )
    );
  }

  function addStep(sIdx: number) {
    setSections((prev) =>
      prev.map((s, i) =>
        i === sIdx
          ? { ...s, steps: [...s.steps, { instruction: "" }] }
          : s
      )
    );
  }

  function removeStep(sIdx: number, stIdx: number) {
    setSections((prev) =>
      prev.map((s, i) =>
        i === sIdx
          ? { ...s, steps: s.steps.filter((_, j) => j !== stIdx) }
          : s
      )
    );
  }

  function updateStep(sIdx: number, stIdx: number, value: string) {
    setSections((prev) =>
      prev.map((s, i) =>
        i === sIdx
          ? {
              ...s,
              steps: s.steps.map((st, j) =>
                j === stIdx ? { ...st, instruction: value } : st
              ),
            }
          : s
      )
    );
  }

  function toggleCategory(catId: string) {
    setSelectedCategories((prev) =>
      prev.includes(catId)
        ? prev.filter((id) => id !== catId)
        : [...prev, catId]
    );
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const input = {
      title,
      description,
      servings: parseInt(servings) || 4,
      prepTimeMinutes: prepTime ? parseInt(prepTime) : null,
      cookTimeMinutes: cookTime ? parseInt(cookTime) : null,
      sourceUrl,
      sections: sections.map((s) => ({
        title: sections.length > 1 ? s.title || null : null,
        ingredients: s.ingredients
          .filter((ing) => ing.name.trim())
          .map((ing) => ({
            name: ing.name,
            quantity: ing.quantity ? parseFloat(ing.quantity) : null,
            unit: ing.unit,
          })),
        steps: s.steps.filter((st) => st.instruction.trim()),
      })),
      categoryIds: selectedCategories,
    };

    startTransition(async () => {
      const result = initialData
        ? await updateRecipe(initialData.id, input)
        : await createRecipe({
            ...input,
            sourceType: defaultSourceType,
          });

      if (result?.error) {
        setError(result.error);
      }
    });
  }

  const primaryStoragePath =
    initialData?.recipe_images?.find((img) => img.is_primary)?.storage_path ??
    null;

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {initialData?.id ? (
        <RecipePrimaryPhotoEditor
          recipeId={initialData.id}
          title={title || initialData.title}
          storagePath={primaryStoragePath}
        />
      ) : null}

      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="title">{t("recipes.recipeName")}</Label>
          <Input
            id="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            autoFocus
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="description">{t("recipes.description")}</Label>
          <Input
            id="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-2">
            <Label htmlFor="servings">{t("recipes.servings")}</Label>
            <Input
              id="servings"
              type="number"
              min="1"
              value={servings}
              onChange={(e) => setServings(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="prepTime">{t("recipes.prepTime")}</Label>
            <Input
              id="prepTime"
              type="number"
              min="0"
              placeholder={t("recipes.minutes")}
              value={prepTime}
              onChange={(e) => setPrepTime(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="cookTime">{t("recipes.cookTime")}</Label>
            <Input
              id="cookTime"
              type="number"
              min="0"
              placeholder={t("recipes.minutes")}
              value={cookTime}
              onChange={(e) => setCookTime(e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="sourceUrl">{t("recipes.source")}</Label>
          <Input
            id="sourceUrl"
            type="url"
            value={sourceUrl}
            onChange={(e) => setSourceUrl(e.target.value)}
            placeholder="https://..."
          />
        </div>
      </div>

      <Separator />

      <div className="space-y-4">
        {sections.map((section, sIdx) => (
          <Card key={sIdx}>
            <div className="px-6 py-3">
              <div className="flex items-center justify-between">
                {sections.length > 1 ? (
                  <Input
                    placeholder={t("recipes.sections.sectionName")}
                    value={section.title}
                    onChange={(e) =>
                      updateSection(sIdx, "title", e.target.value)
                    }
                    className="text-base font-semibold border-0 px-0 shadow-none focus-visible:ring-0"
                  />
                ) : (
                  <CardTitle className="text-base">
                    {t("recipes.ingredients")} & {t("recipes.steps")}
                  </CardTitle>
                )}
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() =>
                      updateSection(sIdx, "collapsed", !section.collapsed)
                    }
                  >
                    {section.collapsed ? (
                      <ChevronDown className="h-4 w-4" />
                    ) : (
                      <ChevronUp className="h-4 w-4" />
                    )}
                  </Button>
                  {sections.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive"
                      onClick={() => removeSection(sIdx)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
            </div>

            {!section.collapsed && (
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>{t("recipes.ingredients")}</Label>
                  {section.ingredients.map((ing, iIdx) => (
                    <div key={iIdx} className="flex items-center gap-2">
                      <GripVertical className="h-4 w-4 text-muted-foreground shrink-0" />
                      <Input
                        placeholder="2"
                        value={ing.quantity}
                        onChange={(e) =>
                          updateIngredient(sIdx, iIdx, "quantity", e.target.value)
                        }
                        className="w-16"
                      />
                      <Input
                        placeholder="cups"
                        value={ing.unit}
                        onChange={(e) =>
                          updateIngredient(sIdx, iIdx, "unit", e.target.value)
                        }
                        className="w-20"
                      />
                      <Input
                        placeholder="Flour"
                        value={ing.name}
                        onChange={(e) =>
                          updateIngredient(sIdx, iIdx, "name", e.target.value)
                        }
                        className="flex-1"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 shrink-0"
                        onClick={() => removeIngredient(sIdx, iIdx)}
                        disabled={section.ingredients.length === 1}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ))}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => addIngredient(sIdx)}
                    className="w-full"
                  >
                    <Plus className="h-3.5 w-3.5 mr-1" />
                    {t("recipes.addIngredient")}
                  </Button>
                </div>

                <Separator />

                <div className="space-y-2">
                  <Label>{t("recipes.steps")}</Label>
                  {section.steps.map((step, stIdx) => (
                    <div key={stIdx} className="flex items-start gap-2">
                      <span className="mt-2.5 text-sm font-medium text-muted-foreground w-6 shrink-0 text-right">
                        {stIdx + 1}.
                      </span>
                      <textarea
                        placeholder={`${t("recipes.steps")} ${stIdx + 1}`}
                        value={step.instruction}
                        onChange={(e) =>
                          updateStep(sIdx, stIdx, e.target.value)
                        }
                        rows={2}
                        className="flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-y"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 mt-1 shrink-0"
                        onClick={() => removeStep(sIdx, stIdx)}
                        disabled={section.steps.length === 1}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ))}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => addStep(sIdx)}
                    className="w-full"
                  >
                    <Plus className="h-3.5 w-3.5 mr-1" />
                    {t("recipes.addStep")}
                  </Button>
                </div>
              </CardContent>
            )}
          </Card>
        ))}

        <Button
          type="button"
          variant="outline"
          onClick={addSection}
          className="w-full"
        >
          <Plus className="h-4 w-4 mr-1" />
          {t("recipes.sections.addSection")}
        </Button>
      </div>

      <Separator />

      {categories.length > 0 && (
        <div className="space-y-2">
          <Label>{t("recipes.categories")}</Label>
          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => toggleCategory(cat.id)}
                className={`rounded-full px-3 py-1 text-sm border transition-colors ${
                  selectedCategories.includes(cat.id)
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background text-foreground border-input hover:bg-accent"
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>
      )}

      <Button type="submit" className="w-full" disabled={isPending}>
        {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        {t("common.save")}
      </Button>
    </form>
  );
}
