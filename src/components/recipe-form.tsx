"use client";

import { useState, useEffect, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { createRecipe } from "@/lib/actions/recipe";
import { createClient } from "@/lib/supabase/client";
import {
  Plus,
  Trash2,
  Loader2,
  GripVertical,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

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

export function RecipeForm() {
  const t = useTranslations();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [servings, setServings] = useState("4");
  const [prepTime, setPrepTime] = useState("");
  const [cookTime, setCookTime] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");

  const [sections, setSections] = useState<Section[]>([
    {
      title: "",
      ingredients: [{ name: "", quantity: "", unit: "" }],
      steps: [{ instruction: "" }],
      collapsed: false,
    },
  ]);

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

    startTransition(async () => {
      const result = await createRecipe({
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
      });

      if (result?.error) {
        setError(result.error);
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <h1 className="text-2xl font-bold">{t("recipes.newRecipe")}</h1>

      {error && (
        <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </div>
      )}

      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="title">{t("recipes.title")}</Label>
          <Input
            id="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            autoFocus
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="description">{t("recipes.source")}</Label>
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
      </div>

      <Separator />

      {/* Sections */}
      <div className="space-y-4">
        {sections.map((section, sIdx) => (
          <Card key={sIdx}>
            <CardHeader className="pb-3">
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
            </CardHeader>

            {!section.collapsed && (
              <CardContent className="space-y-4">
                {/* Ingredients */}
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

                {/* Steps */}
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

      {/* Categories */}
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
