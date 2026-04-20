"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  uploadRecipePrimaryPhoto,
  removeRecipePrimaryPhoto,
} from "@/lib/actions/recipe-photo";
import { Camera, ImagePlus, Loader2, Trash2 } from "lucide-react";

interface RecipePrimaryPhotoEditorProps {
  recipeId: string;
  title: string;
  /** Primary image storage path relative to bucket `recipe-images`. */
  storagePath: string | null;
}

export function RecipePrimaryPhotoEditor({
  recipeId,
  title,
  storagePath,
}: RecipePrimaryPhotoEditorProps) {
  const t = useTranslations("recipes");
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const imageUrl =
    storagePath && base
      ? `${base}/storage/v1/object/public/recipe-images/${storagePath}`
      : null;

  function runUpload(file: File) {
    setError(null);
    const fd = new FormData();
    fd.append("photo", file);
    startTransition(async () => {
      const res = await uploadRecipePrimaryPhoto(recipeId, fd);
      if (!res.success) {
        setError(res.error);
        return;
      }
      router.refresh();
    });
  }

  function onFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) runUpload(file);
  }

  function onRemove() {
    setError(null);
    startTransition(async () => {
      const res = await removeRecipePrimaryPhoto(recipeId);
      if (!res.success) {
        setError(res.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="space-y-3">
      <div className="aspect-video w-full overflow-hidden rounded-xl border border-outline-variant/80 bg-surface-container">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={title}
            className="h-full w-full object-cover"
          />
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={isPending}
            className="flex h-full w-full flex-col items-center justify-center gap-2 p-6 text-center text-on-surface-variant ui-transition hover:bg-primary-container/30"
          >
            {isPending ? (
              <Loader2 className="h-10 w-10 animate-spin opacity-70" />
            ) : (
              <>
                <ImagePlus className="h-12 w-12 opacity-60" aria-hidden />
                <span className="text-label-large text-on-surface">
                  {t("recipeThumbnailAdd")}
                </span>
                <span className="max-w-xs text-caption">{t("recipeThumbnailHint")}</span>
              </>
            )}
          </button>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        name="photo"
        accept="image/*"
        className="hidden"
        disabled={isPending}
        onChange={onFileChange}
      />
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        disabled={isPending}
        onChange={onFileChange}
      />

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant={imageUrl ? "secondary" : "default"}
          size="sm"
          disabled={isPending}
          onClick={() => inputRef.current?.click()}
          data-testid="recipe-photo-choose-file"
        >
          {isPending ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Camera className="mr-2 h-4 w-4" />
          )}
          {imageUrl ? t("recipeThumbnailChange") : t("recipeThumbnailAdd")}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isPending}
          onClick={() => cameraRef.current?.click()}
        >
          <Camera className="mr-2 h-4 w-4" />
          {t("photoImportTakePhoto")}
        </Button>
        {imageUrl ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-destructive hover:text-destructive"
            disabled={isPending}
            onClick={onRemove}
            data-testid="recipe-photo-remove"
          >
            <Trash2 className="mr-2 h-4 w-4" />
            {t("recipeThumbnailRemove")}
          </Button>
        ) : null}
      </div>

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
