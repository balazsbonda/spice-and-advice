"use client";

import { useState, useRef, useTransition, useCallback } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createRecipe } from "@/lib/actions/recipe";
import { Link, useRouter } from "@/i18n/navigation";
import {
  ArrowLeft,
  Camera,
  Loader2,
  CheckCircle2,
  ImageIcon,
  Plus,
  X,
  RotateCcw,
  Pencil,
} from "lucide-react";
import type { ImportedRecipePayload } from "@/lib/import-recipe-types";
import type { ImportPhotoMode } from "@/lib/import-recipe-types";
import type { RecipeSourceType } from "@/lib/recipe-source-type";
import { writeImportDraftToSession } from "@/lib/import-draft";

interface PhotoImportClientProps {
  importMode: ImportPhotoMode;
  sourceTypeOnSave: RecipeSourceType;
  pageTitle: string;
  emptyHint: string;
  /** Optional bullets shown above the drop zone when no photos yet */
  captureTips?: string[];
}

interface PhotoEntry {
  id: string;
  file: File;
  previewUrl: string;
}

const MAX_PHOTOS = 5;

export function PhotoImportClient({
  importMode,
  sourceTypeOnSave,
  pageTitle,
  emptyHint,
  captureTips,
}: PhotoImportClientProps) {
  const t = useTranslations();
  const tCommon = useTranslations("common");
  const tRecipes = useTranslations("recipes");
  const router = useRouter();
  /** Opens device camera on mobile when `capture` is set (see MDN `capture`). */
  const cameraFileRef = useRef<HTMLInputElement>(null);
  /** Photo library / files without `capture` so gallery stays available. */
  const galleryFileRef = useRef<HTMLInputElement>(null);
  const [photos, setPhotos] = useState<PhotoEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<ImportedRecipePayload | null>(null);
  const [parsingNotes, setParsingNotes] = useState<string[]>([]);
  const [rawTranscript, setRawTranscript] = useState<string | null>(null);
  const [localeHint, setLocaleHint] = useState("");
  const [isPending, startTransition] = useTransition();

  const handleFilesSelected = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const selectedFiles = e.target.files;
      if (!selectedFiles) return;

      setError(null);

      const remaining = MAX_PHOTOS - photos.length;
      const filesToAdd = Array.from(selectedFiles).slice(0, remaining);

      const newEntries: PhotoEntry[] = filesToAdd.map((file) => ({
        id: crypto.randomUUID(),
        file,
        previewUrl: URL.createObjectURL(file),
      }));

      setPhotos((prev) => [...prev, ...newEntries]);

      e.target.value = "";
    },
    [photos.length]
  );

  function removePhoto(id: string) {
    setPhotos((prev) => {
      const removed = prev.find((p) => p.id === id);
      if (removed) URL.revokeObjectURL(removed.previewUrl);
      return prev.filter((p) => p.id !== id);
    });
  }

  function resetAll() {
    photos.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    setPhotos([]);
    setPreview(null);
    setParsingNotes([]);
    setRawTranscript(null);
    setError(null);
  }

  async function handleAnalyze() {
    if (photos.length === 0) return;

    setLoading(true);
    setError(null);
    setPreview(null);
    setParsingNotes([]);
    setRawTranscript(null);

    try {
      const formData = new FormData();
      for (const photo of photos) {
        formData.append("photo", photo.file);
      }
      formData.append("importMode", importMode);
      if (localeHint.trim()) {
        formData.append("localeHint", localeHint.trim());
      }

      const res = await fetch("/api/import-recipe-photo", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || tRecipes("photoError"));
      } else {
        setPreview(data.recipe as ImportedRecipePayload);
        setParsingNotes(
          Array.isArray(data.parsingNotes) ? data.parsingNotes : []
        );
        setRawTranscript(
          typeof data.rawTranscript === "string" ? data.rawTranscript : null
        );
      }
    } catch {
      setError(tRecipes("photoError"));
    } finally {
      setLoading(false);
    }
  }

  function handleSave() {
    if (!preview) return;
    startTransition(async () => {
      const result = await createRecipe({
        ...preview,
        categoryIds: [],
        sourceType: sourceTypeOnSave,
      });
      if (result?.error) setError(result.error);
    });
  }

  function handleEditInForm() {
    if (!preview) return;
    writeImportDraftToSession({
      recipe: preview,
      sourceType: sourceTypeOnSave,
      parsingNotes: parsingNotes.length ? parsingNotes : undefined,
    });
    router.push("/recipes/new?prefill=1");
  }

  const canAddMore = photos.length < MAX_PHOTOS;

  return (
    <div className="mx-auto max-w-lg px-4 py-6 space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/recipes">
          <Button variant="ghost" size="icon" aria-label={tCommon("back")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
      </div>

      {captureTips && captureTips.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">
              {tRecipes("handwritingTipsTitle")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="list-disc space-y-1 pl-4 text-sm text-muted-foreground">
              {captureTips.map((tip, i) => (
                <li key={i}>{tip}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {importMode === "handwriting" && (
        <Card>
          <CardContent className="pt-4 space-y-2">
            <Label htmlFor="localeHint">{tRecipes("localeHintLabel")}</Label>
            <Input
              id="localeHint"
              value={localeHint}
              onChange={(e) => setLocaleHint(e.target.value)}
              placeholder={tRecipes("localeHintPlaceholder")}
            />
            <p className="text-xs text-muted-foreground">
              {tRecipes("localeHintHelp")}
            </p>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="pt-4 space-y-4">
          <input
            ref={cameraFileRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFilesSelected}
            className="sr-only"
            tabIndex={-1}
            aria-hidden
          />
          <input
            ref={galleryFileRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handleFilesSelected}
            className="sr-only"
            tabIndex={-1}
            aria-hidden
          />

          {photos.length === 0 ? (
            <div className="rounded-lg border-2 border-dashed border-muted-foreground/25 p-4 sm:p-6 space-y-4">
              <div className="text-center space-y-1">
                <p className="font-medium">{pageTitle}</p>
                <p className="text-sm text-muted-foreground">{emptyHint}</p>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Button
                  type="button"
                  variant="secondary"
                  className="h-auto min-h-24 flex-col gap-2 py-4"
                  onClick={() => cameraFileRef.current?.click()}
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                    <Camera className="h-6 w-6 text-muted-foreground" aria-hidden />
                  </div>
                  <span>{tRecipes("photoImportTakePhoto")}</span>
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  className="h-auto min-h-24 flex-col gap-2 py-4"
                  onClick={() => galleryFileRef.current?.click()}
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                    <ImageIcon className="h-6 w-6 text-muted-foreground" aria-hidden />
                  </div>
                  <span>{tRecipes("photoImportChoosePhotos")}</span>
                </Button>
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-2">
                {photos.map((photo) => (
                  <div key={photo.id} className="relative group">
                    <div className="aspect-[3/4] overflow-hidden rounded-lg bg-muted">
                      <img
                        src={photo.previewUrl}
                        alt={tRecipes("photoPage")}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    {!loading && !preview && (
                      <button
                        type="button"
                        onClick={() => removePhoto(photo.id)}
                        className="absolute -top-1.5 -right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-destructive text-destructive-foreground shadow-sm opacity-0 group-hover:opacity-100 transition-opacity"
                        aria-label={t("common.delete")}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}

                {canAddMore && !loading && !preview && (
                  <div className="aspect-[3/4] flex flex-col overflow-hidden rounded-lg border-2 border-dashed border-muted-foreground/25">
                    <button
                      type="button"
                      onClick={() => cameraFileRef.current?.click()}
                      className="flex flex-1 flex-col items-center justify-center gap-0.5 border-b border-dashed border-muted-foreground/25 bg-muted/20 px-1 py-1 text-center transition-colors hover:bg-muted/40"
                      title={tRecipes("photoImportTakePhoto")}
                    >
                      <Camera className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
                      <span className="text-[10px] leading-tight text-muted-foreground">
                        {tRecipes("photoImportTakePhoto")}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => galleryFileRef.current?.click()}
                      className="flex flex-1 flex-col items-center justify-center gap-0.5 bg-muted/20 px-1 py-1 text-center transition-colors hover:bg-muted/40"
                      title={tRecipes("photoImportChoosePhotos")}
                    >
                      <Plus className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
                      <span className="text-[10px] leading-tight text-muted-foreground">
                        {tRecipes("photoImportChoosePhotos")}
                      </span>
                    </button>
                  </div>
                )}
              </div>

              <p className="text-xs text-muted-foreground text-center">
                {tRecipes("photoCount", {
                  count: photos.length,
                  max: MAX_PHOTOS,
                })}
              </p>

              {loading && (
                <div className="flex items-center justify-center gap-2 py-4">
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <span className="text-sm text-muted-foreground">
                    {tRecipes("analyzing")}
                  </span>
                </div>
              )}

              {!loading && !preview && (
                <Button onClick={handleAnalyze} className="w-full">
                  <Camera className="h-4 w-4 mr-2" />
                  {tRecipes("analyzePhotos")}
                </Button>
              )}
            </>
          )}

          {error && (
            <p className="text-sm text-destructive mt-4">{error}</p>
          )}
        </CardContent>
      </Card>

      {preview && (
        <>
          {(rawTranscript || parsingNotes.length > 0) && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">
                  {tRecipes("extractionDetailsTitle")}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {parsingNotes.length > 0 && (
                  <div>
                    <p className="text-xs font-medium text-muted-foreground mb-1">
                      {tRecipes("parsingNotesLabel")}
                    </p>
                    <ul className="text-sm list-disc pl-4 space-y-1">
                      {parsingNotes.map((n, i) => (
                        <li key={i}>{n}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {rawTranscript ? (
                  <div>
                    <p className="text-xs font-medium text-muted-foreground mb-1">
                      {tRecipes("rawTranscriptLabel")}
                    </p>
                    <pre className="max-h-48 overflow-auto rounded-md border bg-muted/40 p-3 text-xs whitespace-pre-wrap font-sans">
                      {rawTranscript}
                    </pre>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-green-500" />
                {preview.title}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {preview.description && (
                <p className="text-sm text-muted-foreground line-clamp-3">
                  {preview.description}
                </p>
              )}

              <div className="flex gap-4 text-sm text-muted-foreground">
                <span>
                  {tRecipes("servings")}: {preview.servings}
                </span>
                {preview.prepTimeMinutes != null && preview.prepTimeMinutes > 0 && (
                  <span>
                    {tRecipes("prepTime")}: {preview.prepTimeMinutes}{" "}
                    {tRecipes("minutes")}
                  </span>
                )}
                {preview.cookTimeMinutes != null && preview.cookTimeMinutes > 0 && (
                  <span>
                    {tRecipes("cookTime")}: {preview.cookTimeMinutes}{" "}
                    {tRecipes("minutes")}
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
                        {tRecipes("ingredients")}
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
                        {tRecipes("steps")}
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

              <div className="flex flex-col gap-2 sm:flex-row">
                <Button
                  variant="outline"
                  onClick={resetAll}
                  className="flex-1"
                  disabled={isPending}
                >
                  <RotateCcw className="h-4 w-4 mr-2" />
                  {tRecipes("retakePhotos")}
                </Button>
                <Button
                  variant="secondary"
                  onClick={handleEditInForm}
                  className="flex-1"
                  disabled={isPending}
                >
                  <Pencil className="h-4 w-4 mr-2" />
                  {tRecipes("editBeforeSave")}
                </Button>
                <Button
                  onClick={handleSave}
                  className="flex-1"
                  disabled={isPending}
                >
                  {isPending && (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  )}
                  {t("common.save")}
                </Button>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
