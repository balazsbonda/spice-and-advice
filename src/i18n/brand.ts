/** Brand strings used when messages are missing keys (hydration / stale bundles). */

export const BRAND_APP_NAME = "Spice & Advice";

export const BRAND_TAGLINE_BY_LOCALE: Record<string, string> = {
  en: "The only place to cook the best",
  hu: "Az egyetlen hely, ahol a legjobbat főzheted",
};

export function getBrandTagline(locale: string): string {
  return BRAND_TAGLINE_BY_LOCALE[locale] ?? BRAND_TAGLINE_BY_LOCALE.en;
}
