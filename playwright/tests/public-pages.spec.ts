import { test, expect } from "@playwright/test";

test.describe("Welcome Page (unauthenticated)", () => {
  test("shows app name and welcome message in English", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Welcome to Spice & Advice"
    );
    await expect(
      page.getByText("All your recipes in one place")
    ).toBeVisible();
  });

  test("shows sign in and sign up buttons", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByRole("link", { name: /sign in/i })
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /sign up/i })
    ).toBeVisible();
  });

  test("sign in button navigates to login page", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: /sign in/i }).click();
    await page.waitForURL(/\/auth\/login/);
    await expect(page.locator('input[type="email"]')).toBeVisible();
  });

  test("sign up button navigates to signup page", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: /sign up/i }).click();
    await page.waitForURL(/\/auth\/signup/);
    await expect(page.locator('input[id="displayName"]')).toBeVisible();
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
  test("shows login form with email, password, and magic link", async ({
    page,
  }) => {
    await page.goto("/auth/login");
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expect(page.locator('input[type="password"]')).toBeVisible();
    await expect(
      page.getByRole("button", { name: /sign in/i })
    ).toBeVisible();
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

  test("email and password inputs have required attribute", async ({
    page,
  }) => {
    await page.goto("/auth/login");
    await expect(page.locator('input[type="email"]')).toHaveAttribute(
      "required",
      ""
    );
    await expect(page.locator('input[type="password"]')).toHaveAttribute(
      "required",
      ""
    );
  });

  test("shows error on invalid credentials", async ({ page }) => {
    await page.goto("/auth/login");
    await page.locator('input[type="email"]').fill("bad@example.com");
    await page.locator('input[type="password"]').fill("wrongpassword");
    await page.getByRole("button", { name: /sign in/i }).click();
    await expect(page.locator(".text-destructive")).toBeVisible({
      timeout: 10000,
    });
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
  test("shows signup form with name, email, password, and confirm password", async ({
    page,
  }) => {
    await page.goto("/auth/signup");
    await expect(page.locator('input[id="displayName"]')).toBeVisible();
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expect(page.locator('input[id="password"]')).toBeVisible();
    await expect(page.locator('input[id="confirmPassword"]')).toBeVisible();
    await expect(
      page.getByRole("button", { name: /sign up/i })
    ).toBeVisible();
  });

  test("shows subtitle", async ({ page }) => {
    await page.goto("/auth/signup");
    await expect(
      page.getByText("Create your account to start saving recipes")
    ).toBeVisible();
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
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expect(page.locator('input[type="password"]')).toBeVisible();
  });

  test("shows error when passwords do not match", async ({ page }) => {
    await page.goto("/auth/signup");
    await page.locator('input[id="displayName"]').fill("Test User");
    await page.locator('input[type="email"]').fill("test@example.com");
    await page.locator('input[id="password"]').fill("password123");
    await page.locator('input[id="confirmPassword"]').fill("different123");
    await page.getByRole("button", { name: /sign up/i }).click();
    await expect(
      page.getByText("Passwords do not match")
    ).toBeVisible();
  });
});
