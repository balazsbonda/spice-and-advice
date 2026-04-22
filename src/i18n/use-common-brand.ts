"use client";

import { useLocale, useMessages } from "next-intl";
import { BRAND_APP_NAME, getBrandTagline } from "@/i18n/brand";

/**
 * Resolves `common.appName` and `common.tagline` from the intl context without
 * calling `t('tagline')` (next-intl throws MISSING_MESSAGE if the key is absent).
 */
export function useCommonBrandCopy() {
  const locale = useLocale();
  const messages = useMessages();
  const common = messages.common as Record<string, unknown> | undefined;

  const appName =
    typeof common?.appName === "string" && common.appName.trim() !== ""
      ? common.appName
      : BRAND_APP_NAME;

  const tagline =
    typeof common?.tagline === "string" && common.tagline.trim() !== ""
      ? common.tagline
      : getBrandTagline(locale);

  return { appName, tagline };
}
