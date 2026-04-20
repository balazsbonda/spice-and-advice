"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { createRecipe } from "@/lib/actions/recipe";
import { Link } from "@/i18n/navigation";
import { ArrowLeft, LinkIcon, Loader2, CheckCircle2 } from "lucide-react";

interface ImportedRecipe {
  title: string;
  description: string;
  servings: number;
  prepTimeMinutes: number | null;
  cookTimeMinutes: number | null;
  sourceUrl: string;
  /** Absolute image URL from JSON-LD or social meta; stored on save via server download. */
  imageUrl?: string | null;
  sections: Array<{
    title: string | null;
    ingredients: Array<{ name: string; quantity: number | null; unit: string }>;
    steps: Array<{ instruction: string }>;
  }>;
}

export default function ImportRecipePage() {
  const t = useTranslations();
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<ImportedRecipe | null>(null);
  const [isPending, startTransition] = useTransition();

  async function handleFetch(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setPreview(null);

    try {
      const res = await fetch("/api/import-recipe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || t("recipes.importError"));
      } else {
        setPreview(data.recipe);
      }
    } catch {
      setError(t("recipes.importError"));
    } finally {
      setLoading(false);
    }
  }

  function handleSave() {
    if (!preview) return;
    startTransition(async () => {
      const { imageUrl, ...rest } = preview;
      const result = await createRecipe({
        ...rest,
        categoryIds: [],
        sourceType: "url_import",
        primaryImageUrl: imageUrl ?? undefined,
      });
      if (result?.error) {
        setError(result.error);
      }
    });
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-6 space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/recipes">
          <Button variant="ghost" size="icon" aria-label={t("common.back")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
      </div>

      <Card>
        <CardContent className="pt-4">
          <form onSubmit={handleFetch} className="space-y-4">
            <div className="space-y-2">
              <Label>{t("recipes.source")}</Label>
              <div className="flex gap-2">
                <Input
                  type="url"
                  placeholder={t("recipes.importPlaceholder")}
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  required
                  autoFocus
                />
                <Button type="submit" disabled={loading}>
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <LinkIcon className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>
            {error && (
              <p className="text-sm text-destructive">{error}</p>
            )}
          </form>
        </CardContent>
      </Card>

      {preview && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-green-500" />
              {preview.title}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {preview.imageUrl ? (
              <div className="relative aspect-video w-full overflow-hidden rounded-lg border bg-muted">
                {/* eslint-disable-next-line @next/next/no-img-element -- arbitrary external preview URL */}
                <img
                  src={preview.imageUrl}
                  alt={preview.title}
                  className="h-full w-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
            ) : null}
            {preview.description && (
              <p className="text-sm text-muted-foreground line-clamp-3">
                {preview.description}
              </p>
            )}

            <div className="flex gap-4 text-sm text-muted-foreground">
              <span>{t("recipes.servings")}: {preview.servings}</span>
              {preview.prepTimeMinutes && (
                <span>
                  {t("recipes.prepTime")}: {preview.prepTimeMinutes} {t("recipes.minutes")}
                </span>
              )}
              {preview.cookTimeMinutes && (
                <span>
                  {t("recipes.cookTime")}: {preview.cookTimeMinutes} {t("recipes.minutes")}
                </span>
              )}
            </div>

            {preview.sections.map((section, sIdx) => (
              <div key={sIdx} className="space-y-2">
                {section.title && (
                  <h3 className="font-semibold text-sm">{section.title}</h3>
                )}
                {section.ingredients.length > 0 && (
                  <div>
                    <p className="text-xs font-medium text-muted-foreground mb-1">
                      {t("recipes.ingredients")}
                    </p>
                    <ul className="text-sm space-y-0.5">
                      {section.ingredients.map((ing, i) => (
                        <li key={i}>
                          {ing.quantity} {ing.unit} {ing.name}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {section.steps.length > 0 && (
                  <div>
                    <p className="text-xs font-medium text-muted-foreground mb-1">
                      {t("recipes.steps")}
                    </p>
                    <ol className="text-sm space-y-1 list-decimal list-inside">
                      {section.steps.map((step, i) => (
                        <li key={i}>{step.instruction}</li>
                      ))}
                    </ol>
                  </div>
                )}
              </div>
            ))}

            <Button
              onClick={handleSave}
              className="w-full"
              disabled={isPending}
            >
              {isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : null}
              {t("common.save")}
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
