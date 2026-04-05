import { test, expect } from "@playwright/test";

test.describe("Welcome Page", () => {
  test("shows app name and welcome message in English", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Welcome to Spice & Advice"
    );
    await expect(
      page.getByText("All your recipes in one place")
    ).toBeVisible();
  });

  test("shows the app icon", async ({ page }) => {
    await page.goto("/");
    const icon = page.locator(".lucide-utensils-crossed");
    await expect(icon).toBeVisible();
  });
});

test.describe("Welcome Page - Hungarian", () => {
  test("shows welcome message in Hungarian", async ({ page }) => {
    await page.goto("/hu");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Üdvözöl a Spice & Advice"
    );
    await expect(
      page.getByText("Minden recepted egy helyen")
    ).toBeVisible();
  });
});

test.describe("Login Page", () => {
  test("shows login form with email input and magic link button", async ({
    page,
  }) => {
    await page.goto("/auth/login");
    await expect(page.getByText("Sign in")).toBeVisible();
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expect(
      page.getByRole("button", { name: /send magic link/i })
    ).toBeVisible();
  });

  test("shows link to signup page", async ({ page }) => {
    await page.goto("/auth/login");
    await expect(page.getByText("Don't have an account?")).toBeVisible();
    const signupLink = page.getByRole("link", { name: /sign up/i });
    await expect(signupLink).toBeVisible();
  });

  test("navigates to signup page", async ({ page }) => {
    await page.goto("/auth/login");
    await page.getByRole("link", { name: /sign up/i }).click();
    await page.waitForURL(/\/auth\/signup/);
    await expect(page.locator('input[id="displayName"]')).toBeVisible();
  });

  test("email input has required attribute", async ({ page }) => {
    await page.goto("/auth/login");
    const emailInput = page.locator('input[type="email"]');
    await expect(emailInput).toHaveAttribute("required", "");
  });
});

test.describe("Login Page - Hungarian", () => {
  test("shows login form in Hungarian", async ({ page }) => {
    await page.goto("/hu/auth/login");
    await expect(
      page.getByRole("button", { name: /bejelentkezési link küldése/i })
    ).toBeVisible();
    await expect(page.getByText("Nincs még fiókod?")).toBeVisible();
  });
});

test.describe("Signup Page", () => {
  test("shows signup form with name and email inputs", async ({ page }) => {
    await page.goto("/auth/signup");
    await expect(
      page.getByRole("button", { name: /sign up/i })
    ).toBeVisible();
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expect(page.locator('input[id="displayName"]')).toBeVisible();
  });

  test("shows link to login page", async ({ page }) => {
    await page.goto("/auth/signup");
    await expect(page.getByText("Already have an account?")).toBeVisible();
    const loginLink = page.getByRole("link", { name: /sign in/i });
    await expect(loginLink).toBeVisible();
  });

  test("navigates to login page", async ({ page }) => {
    await page.goto("/auth/signup");
    await page.getByRole("link", { name: /sign in/i }).click();
    await page.waitForURL(/\/auth\/login/);
    await expect(page.getByText("Sign in")).toBeVisible();
  });
});
