import { redirect } from "@/i18n/navigation";
import { RecipeBrowse } from "@/components/recipe-browse";
import { getLocale } from "next-intl/server";
import { getCurrentUserId } from "@/lib/auth/get-user-id";
import { fetchBrowseRecipesPage } from "@/lib/data/recipes";

export default async function RecipesPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const userId = await getCurrentUserId();

  if (!userId) {
    const locale = await getLocale();
    redirect({ href: "/auth/login", locale });
  }

  const params = await searchParams;
  const pageRaw = Number.parseInt(params.page ?? "1", 10);
  const page = Number.isNaN(pageRaw) ? 1 : Math.max(1, pageRaw);
  const { recipes, totalCount, pageSize } = await fetchBrowseRecipesPage({ page });

  return (
    <RecipeBrowse
      recipes={recipes}
      currentUserId={userId as string}
      page={page}
      pageSize={pageSize}
      totalCount={totalCount}
    />
  );
}
