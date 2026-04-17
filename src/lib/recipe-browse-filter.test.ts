import { describe, it, expect } from "vitest";
import {
  dedupRecipesById,
  collectCategoryOptions,
  filterBrowseRecipes,
  type BrowseRecipe,
} from "./recipe-browse-filter";

const userA = "user-a-id";
const userB = "user-b-id";

function recipe(
  partial: Partial<BrowseRecipe> & Pick<BrowseRecipe, "id" | "title" | "created_by">
): BrowseRecipe {
  return {
    description: null,
    servings: 4,
    prep_time_minutes: null,
    cook_time_minutes: null,
    recipe_images: [],
    recipe_categories: [],
    ...partial,
  };
}

describe("dedupRecipesById", () => {
  it("removes duplicate ids keeping first occurrence", () => {
    const input = [
      recipe({ id: "1", title: "First", created_by: userA }),
      recipe({ id: "1", title: "Dup", created_by: userA }),
      recipe({ id: "2", title: "Second", created_by: userA }),
    ];
    expect(dedupRecipesById(input)).toHaveLength(2);
    expect(dedupRecipesById(input)[0].title).toBe("First");
  });
});

describe("collectCategoryOptions", () => {
  it("returns unique categories sorted by name", () => {
    const recipes: BrowseRecipe[] = [
      recipe({
        id: "r1",
        title: "A",
        created_by: userA,
        recipe_categories: [
          {
            category_id: "c2",
            categories: { id: "c2", name: "Zebra", slug: "zebra" },
          },
          {
            category_id: "c1",
            categories: { id: "c1", name: "Apple", slug: "apple" },
          },
        ],
      }),
      recipe({
        id: "r2",
        title: "B",
        created_by: userA,
        recipe_categories: [
          {
            category_id: "c1",
            categories: { id: "c1", name: "Apple", slug: "apple" },
          },
        ],
      }),
    ];
    const opts = collectCategoryOptions(recipes);
    expect(opts).toEqual([
      { id: "c1", name: "Apple" },
      { id: "c2", name: "Zebra" },
    ]);
  });
});

describe("filterBrowseRecipes", () => {
  const recipes: BrowseRecipe[] = [
    recipe({
      id: "mine-1",
      title: "Chocolate Cake",
      description: "Rich dessert",
      created_by: userA,
    }),
    recipe({
      id: "shared-1",
      title: "Apple Pie",
      description: "Classic",
      created_by: userB,
    }),
    recipe({
      id: "mine-2",
      title: "Apple Tart",
      description: null,
      created_by: userA,
    }),
  ];

  it("filters mine only", () => {
    const out = filterBrowseRecipes(recipes, userA, {
      tab: "mine",
      query: "",
      categoryId: null,
      sort: "recent",
    });
    expect(out.map((r) => r.id)).toEqual(["mine-1", "mine-2"]);
  });

  it("filters shared only", () => {
    const out = filterBrowseRecipes(recipes, userA, {
      tab: "shared",
      query: "",
      categoryId: null,
      sort: "recent",
    });
    expect(out.map((r) => r.id)).toEqual(["shared-1"]);
  });

  it("matches query on title case-insensitively", () => {
    const out = filterBrowseRecipes(recipes, userA, {
      tab: "all",
      query: "apple",
      categoryId: null,
      sort: "recent",
    });
    expect(out.map((r) => r.id)).toEqual(["shared-1", "mine-2"]);
  });

  it("matches query on description", () => {
    const out = filterBrowseRecipes(recipes, userA, {
      tab: "all",
      query: "dessert",
      categoryId: null,
      sort: "recent",
    });
    expect(out.map((r) => r.id)).toEqual(["mine-1"]);
  });

  it("sorts A-Z", () => {
    const out = filterBrowseRecipes(recipes, userA, {
      tab: "all",
      query: "",
      categoryId: null,
      sort: "az",
    });
    expect(out.map((r) => r.title)).toEqual([
      "Apple Pie",
      "Apple Tart",
      "Chocolate Cake",
    ]);
  });

  it("filters by category id", () => {
    const withCats: BrowseRecipe[] = [
      recipe({
        id: "a",
        title: "One",
        created_by: userA,
        recipe_categories: [
          {
            category_id: "veg",
            categories: { id: "veg", name: "Veg", slug: "veg" },
          },
        ],
      }),
      recipe({
        id: "b",
        title: "Two",
        created_by: userA,
        recipe_categories: [
          {
            category_id: "meat",
            categories: { id: "meat", name: "Meat", slug: "meat" },
          },
        ],
      }),
    ];
    const out = filterBrowseRecipes(withCats, userA, {
      tab: "all",
      query: "",
      categoryId: "veg",
      sort: "recent",
    });
    expect(out.map((r) => r.id)).toEqual(["a"]);
  });
});
