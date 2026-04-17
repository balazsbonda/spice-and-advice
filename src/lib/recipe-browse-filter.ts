/**
 * Pure helpers for the recipe browse landing page (filtering, dedupe, categories).
 * Kept separate from React for unit testing.
 */

export type BrowseRecipe = {
  id: string;
  title: string;
  description: string | null;
  servings: number;
  prep_time_minutes: number | null;
  cook_time_minutes: number | null;
  created_by: string;
  recipe_images: Array<{ storage_path: string; is_primary: boolean }>;
  recipe_categories: Array<{
    category_id: string;
    categories:
      | { id: string; name: string; slug: string }
      | { id: string; name: string; slug: string }[]
      | null;
  }>;
};

export type BrowseTab = "all" | "mine" | "shared";
export type BrowseSort = "recent" | "az";

export function dedupRecipesById<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter((r) => {
    if (seen.has(r.id)) return false;
    seen.add(r.id);
    return true;
  });
}

function normalizeCategory(
  rc: BrowseRecipe["recipe_categories"][number]
): { id: string; name: string; slug: string } | null {
  const c = rc.categories;
  if (!c) return null;
  return Array.isArray(c) ? c[0] ?? null : c;
}

export function collectCategoryOptions(
  recipes: BrowseRecipe[]
): Array<{ id: string; name: string }> {
  const map = new Map<string, { id: string; name: string }>();
  for (const r of recipes) {
    for (const rc of r.recipe_categories) {
      const cat = normalizeCategory(rc);
      if (cat) map.set(cat.id, { id: cat.id, name: cat.name });
    }
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export function filterBrowseRecipes(
  recipes: BrowseRecipe[],
  currentUserId: string,
  opts: {
    tab: BrowseTab;
    query: string;
    categoryId: string | null;
    sort: BrowseSort;
  }
): BrowseRecipe[] {
  const q = opts.query.trim().toLowerCase();
  let list = [...recipes];

  if (opts.tab === "mine") {
    list = list.filter((r) => r.created_by === currentUserId);
  } else if (opts.tab === "shared") {
    list = list.filter((r) => r.created_by !== currentUserId);
  }

  if (opts.categoryId) {
    list = list.filter((r) =>
      r.recipe_categories.some((rc) => rc.category_id === opts.categoryId)
    );
  }

  if (q) {
    list = list.filter((r) => {
      const title = r.title.toLowerCase();
      const desc = (r.description ?? "").toLowerCase();
      return title.includes(q) || desc.includes(q);
    });
  }

  if (opts.sort === "az") {
    list = [...list].sort((a, b) =>
      a.title.localeCompare(b.title, undefined, { sensitivity: "base" })
    );
  }

  return list;
}
