import { describe, expect, it } from "vitest";
import {
  buildRecipeEditPath,
  buildRecipePath,
  extractRecipeIdFromParam,
  recipeSlugFromTitle,
} from "./paths";

describe("recipeSlugFromTitle", () => {
  it("normalizes accents and punctuation", () => {
    expect(recipeSlugFromTitle("Crème brûlée! 2026")).toBe("creme-brulee-2026");
  });

  it("falls back for empty titles", () => {
    expect(recipeSlugFromTitle("   ")).toBe("recipe");
  });
});

describe("extractRecipeIdFromParam", () => {
  it("returns raw id for legacy id-only routes", () => {
    expect(extractRecipeIdFromParam("uuid-123")).toBe("uuid-123");
  });

  it("extracts id from slug-id routes", () => {
    expect(extractRecipeIdFromParam("best-soup--uuid-123")).toBe("uuid-123");
  });
});

describe("buildRecipePath helpers", () => {
  it("builds canonical detail and edit paths", () => {
    expect(buildRecipePath("id-1", "Paprika Chicken")).toBe(
      "/recipes/paprika-chicken--id-1"
    );
    expect(buildRecipeEditPath("id-1", "Paprika Chicken")).toBe(
      "/recipes/paprika-chicken--id-1/edit"
    );
  });
});
