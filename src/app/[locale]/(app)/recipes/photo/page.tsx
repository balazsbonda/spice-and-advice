import { getTranslations } from "next-intl/server";
import { PhotoImportClient } from "@/components/photo-import-client";

export default async function ImportPhotoPage() {
  const t = await getTranslations("recipes");

  return (
    <PhotoImportClient
      importMode="printed"
      sourceTypeOnSave="photo_import"
      pageTitle={t("importByPhoto")}
      emptyHint={t("photoImportHint")}
    />
  );
}
