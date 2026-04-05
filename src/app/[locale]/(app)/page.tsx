import { redirect } from "@/i18n/navigation";
import { getLocale } from "next-intl/server";

export default async function AppHomePage() {
  const locale = await getLocale();
  redirect({ href: "/recipes", locale });
}
