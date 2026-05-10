"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { RecipeCard } from "@/components/recipe-card";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  BookOpen,
  LinkIcon,
  Camera,
  PenLine,
  Search,
  SlidersHorizontal,
  LayoutList,
  LayoutGrid,
  PanelTop,
} from "lucide-react";
import type { RecipeCardVariant } from "@/components/recipe-card";
import {
  type BrowseRecipe,
  type BrowseTab,
  type BrowseSort,
  collectCategoryOptions,
  filterBrowseRecipes,
} from "@/lib/recipe-browse-filter";
import { EmptyState } from "@/components/empty-state";
import { FilterChipRow } from "@/components/filter-chip-row";

function emptyMessage(
  tab: BrowseTab,
  query: string,
  categoryId: string | null,
  t: (key: string) => string
) {
  if (tab === "shared") return t("emptyShared");
  if (tab === "mine") return t("emptyMine");
  if (query.trim() || categoryId) return t("emptyFiltered");
  return t("noRecipes");
}

export type { BrowseRecipe };

export function RecipeBrowse({
  recipes,
  currentUserId,
  page,
  pageSize,
  totalCount,
}: {
  recipes: BrowseRecipe[];
  currentUserId: string;
  page: number;
  pageSize: number;
  totalCount: number;
}) {
  const t = useTranslations("recipes");
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<BrowseTab>("all");
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [sort, setSort] = useState<BrowseSort>("recent");
  const [cardLayout, setCardLayout] = useState<RecipeCardVariant>("compact");

  const categoryOptions = useMemo(
    () => collectCategoryOptions(recipes),
    [recipes]
  );

  const filtered = useMemo(
    () =>
      filterBrowseRecipes(recipes, currentUserId, {
        tab,
        query,
        categoryId,
        sort,
      }),
    [recipes, tab, categoryId, query, sort, currentUserId]
  );
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const canGoPrev = page > 1;
  const canGoNext = page < totalPages;

  return (
    <div
      className="mx-auto max-w-5xl px-4 py-6"
      data-testid="recipe-browse"
    >
      <div className="mb-6 space-y-1">
        <p className="text-body-medium text-on-surface-variant">
          {t("browseSubtitle")}
        </p>
      </div>

      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground pointer-events-none" />
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("searchPlaceholder")}
          className="pl-9 h-11"
          aria-label={t("searchPlaceholder")}
          data-testid="recipe-search-input"
        />
      </div>

      <FilterChipRow
        className="mb-4"
        scrollProps={{
          role: "tablist",
          "aria-label": t("browseTitle"),
        }}
      >
        {(["all", "mine", "shared"] as const).map((key) => (
          <Button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            variant={tab === key ? "default" : "outline"}
            size="sm"
            className="shrink-0 rounded-[var(--radius-chip)] px-4"
            onClick={() => setTab(key)}
            data-testid={`recipe-tab-${key}`}
          >
            {t(`tab_${key}`)}
          </Button>
        ))}
      </FilterChipRow>

      <FilterChipRow
        label={
          <span className="inline-flex items-center gap-1">
            <SlidersHorizontal className="h-3.5 w-3.5" />
            {t("sortLabel")}
          </span>
        }
        className="mb-4"
      >
        <Button
          type="button"
          variant={sort === "recent" ? "secondary" : "outline"}
          size="sm"
          className="h-8 shrink-0 rounded-[var(--radius-chip)] text-xs"
          onClick={() => setSort("recent")}
          data-testid="recipe-sort-recent"
        >
          {t("sortRecent")}
        </Button>
        <Button
          type="button"
          variant={sort === "az" ? "secondary" : "outline"}
          size="sm"
          className="h-8 shrink-0 rounded-[var(--radius-chip)] text-xs"
          onClick={() => setSort("az")}
          data-testid="recipe-sort-az"
        >
          {t("sortAz")}
        </Button>
      </FilterChipRow>

      {categoryOptions.length > 0 && (
        <FilterChipRow
          label={t("filterByCategory")}
          className="mb-5"
          data-testid="recipe-category-filters"
        >
          <Button
            type="button"
            variant={categoryId === null ? "secondary" : "outline"}
            size="sm"
            className="shrink-0 rounded-[var(--radius-chip)]"
            onClick={() => setCategoryId(null)}
            data-testid="recipe-category-all"
          >
            {t("allCategories")}
          </Button>
          {categoryOptions.map((cat) => (
            <Button
              key={cat.id}
              type="button"
              variant={categoryId === cat.id ? "secondary" : "outline"}
              size="sm"
              className="shrink-0 rounded-[var(--radius-chip)]"
              onClick={() =>
                setCategoryId((c) => (c === cat.id ? null : cat.id))
              }
              data-testid={`recipe-category-${cat.id}`}
            >
              {cat.name}
            </Button>
          ))}
        </FilterChipRow>
      )}

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p
          className="text-xs text-muted-foreground tabular-nums"
          data-testid="recipe-result-count"
        >
          {t("resultCount", { count: filtered.length })}
        </p>
        <p className="text-xs text-muted-foreground">
          Showing page {page} of {totalPages} ({totalCount} total)
        </p>
        <div className="flex items-center gap-2">
          <div
            className="flex rounded-lg border p-0.5"
            role="group"
            aria-label={t("viewLayout")}
          >
            <Button
              type="button"
              variant={cardLayout === "compact" ? "secondary" : "ghost"}
              size="sm"
              className="h-8 px-2.5"
              onClick={() => setCardLayout("compact")}
              data-testid="recipe-view-list"
              title={t("viewList")}
            >
              <LayoutList className="h-4 w-4" />
              <span className="sr-only">{t("viewList")}</span>
            </Button>
            <Button
              type="button"
              variant={cardLayout === "grid" ? "secondary" : "ghost"}
              size="sm"
              className="h-8 px-2.5"
              onClick={() => setCardLayout("grid")}
              data-testid="recipe-view-grid"
              title={t("viewGrid")}
            >
              <LayoutGrid className="h-4 w-4" />
              <span className="sr-only">{t("viewGrid")}</span>
            </Button>
            <Button
              type="button"
              variant={cardLayout === "comfortable" ? "secondary" : "ghost"}
              size="sm"
              className="h-8 px-2.5"
              onClick={() => setCardLayout("comfortable")}
              data-testid="recipe-view-cards"
              title={t("viewCards")}
            >
              <PanelTop className="h-4 w-4" />
              <span className="sr-only">{t("viewCards")}</span>
            </Button>
          </div>
        </div>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-2 sm:grid-cols-3">
        <Link href="/recipes/import">
          <Button
            size="sm"
            variant="outline"
            className="w-full"
            data-testid="recipe-import-link"
          >
            <LinkIcon className="h-4 w-4 mr-1" />
            {t("importByLink")}
          </Button>
        </Link>
        <Link href="/recipes/photo">
          <Button
            size="sm"
            variant="outline"
            className="w-full"
            data-testid="recipe-import-photo"
          >
            <Camera className="h-4 w-4 mr-1" />
            {t("importByPhoto")}
          </Button>
        </Link>
        <Link href="/recipes/import/handwriting">
          <Button
            size="sm"
            variant="outline"
            className="w-full"
            data-testid="recipe-import-handwriting"
          >
            <PenLine className="h-4 w-4 mr-1" />
            {t("importByHandwriting")}
          </Button>
        </Link>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          description={emptyMessage(tab, query, categoryId, t)}
          className="border-outline-variant/60 bg-surface-container/30"
          data-testid="recipe-browse-empty"
        >
          {tab === "mine" && !query && !categoryId && (
            <Link href="/recipes/new">
              <Button size="sm" data-testid="recipe-new-button">
                {t("newRecipe")}
              </Button>
            </Link>
          )}
        </EmptyState>
      ) : (
        <div className="space-y-4">
          <div
            className={
              cardLayout === "grid"
                ? "grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4"
                : cardLayout === "compact"
                  ? "flex flex-col gap-2"
                  : "grid gap-4 sm:grid-cols-2"
            }
            data-testid="recipe-browse-grid"
          >
            {filtered.map((recipe) => {
              const primaryImage = recipe.recipe_images.find(
                (img) => img.is_primary
              );
              const isMine = recipe.created_by === currentUserId;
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
                  badge={isMine ? null : t("badgeShared")}
                  variant={cardLayout}
                />
              );
            })}
          </div>
          <div className="flex items-center justify-end gap-2">
            <Link href={canGoPrev ? `/recipes?page=${page - 1}` : "/recipes"} aria-disabled={!canGoPrev}>
              <Button variant="outline" size="sm" disabled={!canGoPrev}>
                Previous
              </Button>
            </Link>
            <Link href={canGoNext ? `/recipes?page=${page + 1}` : `/recipes?page=${page}`}>
              <Button variant="outline" size="sm" disabled={!canGoNext}>
                Next
              </Button>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
