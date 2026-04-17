import { test, expect } from "@playwright/test";

const hasE2EAuth = Boolean(
  process.env.E2E_EMAIL?.trim() && process.env.E2E_PASSWORD
);

/** next-intl may keep or omit `/en` / `/hu` depending on localePrefix. */
function isRecipesIndexPath(pathname: string) {
  return (
    pathname === "/recipes" ||
    pathname === "/en/recipes" ||
    pathname === "/hu/recipes"
  );
}

function isNewRecipePath(pathname: string) {
  return /\/(?:en\/|hu\/)?recipes\/new$/i.test(pathname);
}

function isRecipeDetailPath(pathname: string) {
  return /^\/(?:en\/|hu\/)?recipes\/[0-9a-f-]{36}$/i.test(pathname);
}

function isRecipeEditPath(pathname: string) {
  return /^\/(?:en\/|hu\/)?recipes\/[0-9a-f-]{36}\/edit$/i.test(pathname);
}

function isGroupDetailPath(pathname: string) {
  return /^\/(?:en\/|hu\/)?groups\/[0-9a-f-]{36}$/i.test(pathname);
}

function isGroupsIndexPath(pathname: string) {
  return (
    pathname === "/groups" ||
    pathname === "/en/groups" ||
    pathname === "/hu/groups"
  );
}

/** User-visible alerts only (excludes Next.js `__next-route-announcer__`). */
function userAlert(page: import("@playwright/test").Page) {
  return page.locator("p.text-destructive[role='alert']");
}

async function login(page: import("@playwright/test").Page) {
  await page.goto("/auth/login");
  await page.locator('input[type="email"]').fill(process.env.E2E_EMAIL!);
  await page
    .locator('input[type="password"]')
    .fill(process.env.E2E_PASSWORD!);
  await page.getByRole("button", { name: /sign in|bejelentkezés/i }).click();
  await page.waitForURL(
    (url) => isRecipesIndexPath(url.pathname),
    { timeout: 25000 }
  );
  await expect(page.getByTestId("recipe-browse")).toBeVisible({
    timeout: 30000,
  });
}

test.describe("Full journey (authenticated)", () => {
  test.beforeEach(async ({ page }) => {
    test.skip(
      !hasE2EAuth,
      "Set E2E_EMAIL and E2E_PASSWORD in .env.local to run authenticated hardening tests."
    );
    await login(page);
  });

  test("recipe browse: tabs, sort, layout, import entry points", async ({ page }) => {
    await expect(page.getByTestId("recipe-tab-all")).toBeVisible();
    await page.getByTestId("recipe-tab-mine").click();
    await expect(page.getByTestId("recipe-tab-mine")).toHaveAttribute(
      "aria-selected",
      "true"
    );
    await page.getByTestId("recipe-sort-az").click();
    await page.getByTestId("recipe-view-grid").click();
    await page.getByTestId("recipe-view-list").click();

    await page.getByTestId("recipe-import-link").click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      /import|url/i
    );
    await page.goBack();
    await expect(page.getByTestId("recipe-browse")).toBeVisible();

    await page.getByTestId("recipe-import-photo").click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      /photo|fotó|magazine|könyv/i
    );
    await page.goBack();

    await page.getByTestId("recipe-import-handwriting").click();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.goBack();
  });

  test("recipe CRUD, scaling, share panel, improve API", async ({ page }) => {
    test.setTimeout(90_000);
    const title = `E2E ${Date.now()}`;
    await page.getByTestId("recipe-new-button").click();
    await page.waitForURL((url) => isNewRecipePath(url.pathname), {
      timeout: 15000,
      waitUntil: "commit",
    });

    await page.locator("#title").fill(title);
    await page.getByPlaceholder("Flour").fill("flour");
    const stepPh = page.locator(
      'textarea[placeholder*="Steps"], textarea[placeholder*="Lépések"]'
    );
    await stepPh.first().fill("Mix well.");
    await page.getByRole("button", { name: /^save|mentés/i }).click();

    await page.waitForURL((url) => isRecipeDetailPath(url.pathname), {
      timeout: 25000,
      waitUntil: "commit",
    });

    await expect(page.getByTestId("recipe-detail")).toBeVisible({
      timeout: 20000,
    });
    await expect(
      page.getByRole("heading", { level: 1, name: title })
    ).toBeVisible({ timeout: 15000 });

    await expect(page.getByTestId("recipe-servings-value")).toHaveText(/\d+/);
    await page.getByTestId("recipe-servings-plus").click();
    await page.getByTestId("recipe-servings-minus").click();

    await page.getByTestId("recipe-share").click();
    await expect(
      page.getByText(/share to group|megosztás csoporttal/i).first()
    ).toBeVisible();
    await page.getByTestId("recipe-share").click();

    const improveResp = page.waitForResponse(
      (r) =>
        r.url().includes("/api/recipe-improve") && r.request().method() === "POST"
    );
    await page.getByTestId("recipe-improve-trigger").click();
    const resp = await improveResp;
    if (resp.status() === 503) {
      await expect(userAlert(page)).toContainText(
        /configured|ANTHROPIC|not configured|Recipe suggestions/i
      );
    } else if (resp.ok()) {
      await expect(
        page
          .getByText(/Flavor|Technique|Substitutions|Íz|Technika|Összefoglaló/i)
          .first()
      ).toBeVisible({ timeout: 20000 });
    } else {
      await expect(userAlert(page)).toBeVisible({ timeout: 5000 });
    }

    await page.getByTestId("recipe-edit").click();
    await page.waitForURL((url) => isRecipeEditPath(url.pathname), {
      timeout: 15000,
      waitUntil: "commit",
    });
    await page.locator("#title").fill(`${title} edited`);
    await page.getByRole("button", { name: /^save|mentés/i }).click();
    await page.waitForURL((url) => isRecipeDetailPath(url.pathname), {
      timeout: 25000,
      waitUntil: "commit",
    });
    await expect(page.getByTestId("recipe-detail")).toBeVisible({
      timeout: 15000,
    });
    await expect(
      page.getByRole("heading", { level: 1, name: `${title} edited` })
    ).toBeVisible({ timeout: 15000 });

    page.once("dialog", (d) => d.accept());
    await page.getByTestId("recipe-delete").click();
    await page.waitForURL(
      (url) => isRecipesIndexPath(url.pathname),
      { timeout: 25000, waitUntil: "commit" }
    );
    await expect(page.getByTestId("recipe-browse")).toBeVisible();
  });

  test("groups: create then leave", async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto("/groups", { waitUntil: "commit" });
    await page.getByTestId("groups-toggle-create").click();
    const name = `pw-e2e-${Date.now()}`;
    await expect(page.getByTestId("groups-new-name-input")).toBeVisible({
      timeout: 10000,
    });
    await page.getByTestId("groups-new-name-input").fill(name);
    await page.getByTestId("groups-create-submit").click();
    try {
      await page.waitForURL((url) => isGroupDetailPath(url.pathname), {
        timeout: 25000,
        waitUntil: "commit",
      });
    } catch {
      const body = await page.locator("body").innerText();
      if (body.includes("row-level security")) {
        throw new Error(
          'Group create failed: Supabase RLS blocked INSERT on "groups". ' +
            "Apply the policies in supabase/migrations/20260417121500_fix_groups_and_recipes_rls.sql " +
            "(Supabase Dashboard → SQL Editor → paste → Run)."
        );
      }
      throw new Error(
        `Timed out waiting for group detail. URL=${page.url()} bodySnippet=${body.slice(0, 500)}`
      );
    }
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();

    await page
      .getByRole("button", { name: /leave group|kilépés/i })
      .click();
    await page.waitForURL((url) => isGroupsIndexPath(url.pathname), {
      timeout: 25000,
      waitUntil: "commit",
    });
  });

  test("join flow shows error for invalid code", async ({ page }) => {
    await page.goto("/groups/join/not-a-real-invite-code-xyz", {
      waitUntil: "commit",
    });
    await page.getByTestId("join-group-submit").scrollIntoViewIfNeeded();
    await page.getByTestId("join-group-submit").click();
    await expect(page.getByTestId("join-group-error")).toBeVisible({
      timeout: 15000,
    });
  });

  test("profile save and sign out", async ({ page }) => {
    await page.goto("/profile", { waitUntil: "commit" });
    await expect(
      page.getByRole("heading", { name: /profile|profil/i })
    ).toBeVisible();
    const display = page.locator("#displayName");
    const previous = await display.inputValue();
    await display.fill(`${previous} (e2e)`);
    await page.getByTestId("profile-account-save").click();
    await expect(page.getByTestId("profile-account-save")).toHaveText(
      /Saved!|Mentve!/,
      { timeout: 15000 }
    );

    await display.fill(previous);
    await page.getByTestId("profile-account-save").click();

    await page
      .getByRole("button", { name: /sign out|kijelentkezés/i })
      .click();
    await page.waitForURL(
      (url) =>
        url.pathname === "/" ||
        url.pathname === "/hu" ||
        url.pathname === "/en",
      { timeout: 15000, waitUntil: "commit" }
    );
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });
});
