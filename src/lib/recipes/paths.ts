const NON_ALNUM = /[^a-z0-9]+/g;
const DUPLICATE_DASH = /-+/g;
const TRAILING_DASH = /^-+|-+$/g;

export function recipeSlugFromTitle(title: string): string {
  const slug = title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(NON_ALNUM, "-")
    .replace(DUPLICATE_DASH, "-")
    .replace(TRAILING_DASH, "");
  return slug || "recipe";
}

export function extractRecipeIdFromParam(routeParam: string): string {
  const separator = "--";
  if (!routeParam.includes(separator)) return routeParam;
  const parts = routeParam.split(separator);
  return parts[parts.length - 1] ?? routeParam;
}

export function buildRecipePath(recipeId: string, title: string): string {
  return `/recipes/${recipeSlugFromTitle(title)}--${recipeId}`;
}

export function buildRecipeEditPath(recipeId: string, title: string): string {
  return `${buildRecipePath(recipeId, title)}/edit`;
}
