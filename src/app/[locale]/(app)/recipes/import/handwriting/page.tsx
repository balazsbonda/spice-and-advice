import { getTranslations } from "next-intl/server";
import { PhotoImportClient } from "@/components/photo-import-client";

export default async function HandwritingImportPage() {
  const t = await getTranslations("recipes");

  const tips = [
    t("handwritingTip1"),
    t("handwritingTip2"),
    t("handwritingTip3"),
    t("handwritingTip4"),
  ];

  return (
    <PhotoImportClient
      importMode="handwriting"
      sourceTypeOnSave="handwriting_import"
      pageTitle={t("importHandwritingTitle")}
      emptyHint={t("handwritingImportHint")}
      captureTips={tips}
    />
  );
}
