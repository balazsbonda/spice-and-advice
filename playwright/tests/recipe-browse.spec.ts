import { test, expect } from "@playwright/test";

const hasE2EAuth = Boolean(
  process.env.E2E_EMAIL?.trim() && process.env.E2E_PASSWORD
);

function isRecipesIndexPath(pathname: string) {
  return (
    pathname === "/recipes" ||
    pathname === "/en/recipes" ||
    pathname === "/hu/recipes"
  );
}

test.describe("Recipe browse (guest)", () => {
  test("recipes index requires authentication", async ({ page }) => {
    await page.goto("/recipes");
    await page.waitForURL(/\/auth\/login/, { timeout: 15000 });
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expect(page.getByTestId("recipe-browse")).toHaveCount(0);
  });

  test("prefixed locale recipes path requires authentication", async ({
    page,
  }) => {
    await page.goto("/en/recipes");
    await page.waitForURL(/\/auth\/login/, { timeout: 15000 });
    await expect(page.locator('input[type="email"]')).toBeVisible();
  });
});

test.describe("Recipe browse (authenticated)", () => {
  test.beforeEach(async ({ page }) => {
    test.skip(
      !hasE2EAuth,
      "Set E2E_EMAIL and E2E_PASSWORD in the environment to run authenticated browse tests."
    );
    await page.goto("/auth/login");
    await page.locator('input[type="email"]').fill(process.env.E2E_EMAIL!);
    await page
      .locator('input[type="password"]')
      .fill(process.env.E2E_PASSWORD!);
    await page.getByRole("button", { name: /sign in/i }).click();
    await page.waitForURL(
      (url) => isRecipesIndexPath(url.pathname),
      { timeout: 25000 }
    );
  });

  test("shows browse layout with search, tabs, and actions", async ({
    page,
  }) => {
    await expect(page.getByTestId("recipe-browse")).toBeVisible();
    await expect(page.getByTestId("recipe-search-input")).toBeVisible();
    await expect(page.getByTestId("recipe-tab-all")).toBeVisible();
    await expect(page.getByTestId("recipe-tab-mine")).toBeVisible();
    await expect(page.getByTestId("recipe-tab-shared")).toBeVisible();
    await expect(page.getByTestId("recipe-sort-recent")).toBeVisible();
    await expect(page.getByTestId("recipe-sort-az")).toBeVisible();
    await expect(page.getByTestId("recipe-result-count")).toBeVisible();
    await expect(page.getByTestId("recipe-new-button")).toBeVisible();
    await expect(page.getByTestId("recipe-import-link")).toBeVisible();
    await expect(page.getByTestId("recipe-import-photo")).toBeVisible();
  });

  test("search input shows empty state when nothing matches", async ({
    page,
  }) => {
    await page.goto("/recipes");
    await expect(page.getByTestId("recipe-browse")).toBeVisible();
    const search = page.getByTestId("recipe-search-input");
    await expect(search).toBeVisible();
    await search.fill("zzzznonexistentrecipestring");
    await expect(page.getByTestId("recipe-browse-empty")).toBeVisible();
    await expect(page.getByTestId("recipe-result-count")).toContainText("0");

    await search.clear();
    await expect(page.getByTestId("recipe-result-count")).toBeVisible();
  });

  test("tab Shared is selectable", async ({ page }) => {
    await page.getByTestId("recipe-tab-shared").click();
    await expect(page.getByTestId("recipe-tab-shared")).toHaveAttribute(
      "aria-selected",
      "true"
    );
    await expect(page.getByTestId("recipe-result-count")).toBeVisible();
  });

  test("A-Z sort button is clickable", async ({ page }) => {
    await page.getByTestId("recipe-sort-az").click();
    await expect(page.getByTestId("recipe-sort-az")).toBeVisible();
  });
});
