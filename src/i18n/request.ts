import { getRequestConfig } from "next-intl/server";
import { hasLocale } from "next-intl";
import type { AbstractIntlMessages } from "next-intl";
import { getBrandTagline } from "@/i18n/brand";
import { routing } from "./routing";

/** Ensures tagline exists if JSON is missing the key (stale bundle, merge issues). */
function withCommonTaglineFallback(
  messages: AbstractIntlMessages,
  locale: string
): AbstractIntlMessages {
  const common = messages.common as Record<string, unknown> | undefined;
  const tagline = common?.tagline;
  if (typeof tagline === "string" && tagline.trim() !== "") {
    return messages;
  }
  return {
    ...messages,
    common: {
      ...(common ?? {}),
      tagline: getBrandTagline(locale),
    },
  };
}

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested)
    ? requested
    : routing.defaultLocale;

  const imported = (await import(`@/messages/${locale}.json`))
    .default as AbstractIntlMessages;

  return {
    locale,
    messages: withCommonTaglineFallback(imported, locale),
  };
});
