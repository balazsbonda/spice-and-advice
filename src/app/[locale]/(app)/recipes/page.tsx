import { useTranslations } from "next-intl";
import { createClient } from "@/lib/supabase/server";
import { RecipeCard } from "@/components/recipe-card";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Plus, BookOpen } from "lucide-react";

export default async function RecipesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: recipes } = await supabase
    .from("recipes")
    .select(
      `
      id,
      title,
      description,
      servings,
      prep_time_minutes,
      cook_time_minutes,
      recipe_images(storage_path, is_primary)
    `
    )
    .eq("created_by", user!.id)
    .order("updated_at", { ascending: false });

  return <RecipesView recipes={recipes ?? []} />;
}

function RecipesView({
  recipes,
}: {
  recipes: Array<{
    id: string;
    title: string;
    description: string | null;
    servings: number;
    prep_time_minutes: number | null;
    cook_time_minutes: number | null;
    recipe_images: Array<{ storage_path: string; is_primary: boolean }>;
  }>;
}) {
  const t = useTranslations("recipes");

  return (
    <div className="mx-auto max-w-lg px-4 py-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <Link href="/recipes/new">
          <Button size="sm">
            <Plus className="h-4 w-4 mr-1" />
            {t("newRecipe")}
          </Button>
        </Link>
      </div>

      {recipes.length === 0 ? (
        <div className="flex flex-col items-center gap-4 py-16 text-center">
          <BookOpen className="h-12 w-12 text-muted-foreground" />
          <p className="text-muted-foreground">{t("noRecipes")}</p>
          <Link href="/recipes/new">
            <Button>
              <Plus className="h-4 w-4 mr-1" />
              {t("newRecipe")}
            </Button>
          </Link>
        </div>
      ) : (
        <div className="grid gap-4">
          {recipes.map((recipe) => {
            const primaryImage = recipe.recipe_images.find(
              (img) => img.is_primary
            );
            return (
              <RecipeCard
                key={recipe.id}
                id={recipe.id}
                title={recipe.title}
                description={recipe.description}
                servings={recipe.servings}
                prepTimeMinutes={recipe.prep_time_minutes}
                cookTimeMinutes={recipe.cook_time_minutes}
                imagePath={
                  primaryImage
                    ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/recipe-images/${primaryImage.storage_path}`
                    : null
                }
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
