import { test, expect } from "@playwright/test";

test.describe("Auth Redirect", () => {
  test("redirects /recipes to login when not authenticated", async ({
    page,
  }) => {
    await page.goto("/recipes");
    await page.waitForURL(/\/auth\/login/, { timeout: 10000 });
    await expect(page.locator('input[type="email"]')).toBeVisible();
  });

  test("redirects /profile to login when not authenticated", async ({
    page,
  }) => {
    await page.goto("/profile");
    await page.waitForURL(/\/auth\/login/, { timeout: 10000 });
    await expect(page.locator('input[type="email"]')).toBeVisible();
  });

  test("redirects /groups to login when not authenticated", async ({
    page,
  }) => {
    await page.goto("/groups");
    await page.waitForURL(/\/auth\/login/, { timeout: 10000 });
    await expect(page.locator('input[type="email"]')).toBeVisible();
  });

  test("redirects /recipes/new to login when not authenticated", async ({
    page,
  }) => {
    await page.goto("/recipes/new");
    await page.waitForURL(/\/auth\/login/, { timeout: 10000 });
    await expect(page.locator('input[type="email"]')).toBeVisible();
  });
});
