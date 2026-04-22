import { redirect } from "@/i18n/navigation";
import { RecipeBrowse } from "@/components/recipe-browse";
import { getLocale } from "next-intl/server";
import { getCurrentUserId } from "@/lib/auth/get-user-id";
import { fetchBrowseRecipes } from "@/lib/data/recipes";

export default async function RecipesPage() {
  const userId = await getCurrentUserId();

  if (!userId) {
    const locale = await getLocale();
    redirect({ href: "/auth/login", locale });
  }

  const recipes = await fetchBrowseRecipes();

  return <RecipeBrowse recipes={recipes} currentUserId={userId as string} />;
}
