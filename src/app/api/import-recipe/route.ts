import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { requireApiUser } from "@/lib/auth/api-auth";
import { applyRateLimit } from "@/lib/security/rate-limit";
import { isSafePublicHttpUrl } from "@/lib/security/url-guard";
import { logApi } from "@/lib/observability/logger";

interface ParsedRecipe {
  title: string;
  description: string;
  servings: number;
  prepTimeMinutes: number | null;
  cookTimeMinutes: number | null;
  sourceUrl: string;
  /** Absolute URL resolved against the imported page when possible. */
  imageUrl: string | null;
  sections: Array<{
    title: string | null;
    ingredients: Array<{ name: string; quantity: number | null; unit: string }>;
    steps: Array<{ instruction: string }>;
  }>;
}
const MAX_REDIRECTS = 5;
const MAX_HTML_BYTES = 1_500_000;

function absoluteUrl(candidate: string, baseUrl: string): string | null {
  try {
    return new URL(candidate.trim(), baseUrl).href;
  } catch {
    return null;
  }
}

/** Schema.org Recipe `image`: string, ImageObject, or array thereof. */
function extractRecipeImageUrl(data: Record<string, unknown>, sourceUrl: string): string | null {
  const raw = data.image;
  if (raw == null) return null;

  const resolve = (v: unknown): string | null => {
    if (typeof v === "string") return absoluteUrl(v, sourceUrl);
    if (typeof v === "object" && v !== null) {
      const o = v as Record<string, unknown>;
      const url = o.url ?? o.contentUrl;
      if (typeof url === "string") return absoluteUrl(url, sourceUrl);
    }
    return null;
  };

  if (Array.isArray(raw)) {
    for (const item of raw) {
      const href = resolve(item);
      if (href) return href;
    }
    return null;
  }

  return resolve(raw);
}

function extractSocialPreviewImage(html: string, baseUrl: string): string | null {
  const patterns = [
    /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i,
    /<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']twitter:image["']/i,
  ];
  for (const re of patterns) {
    const m = html.match(re);
    if (m?.[1]?.trim()) {
      const href = absoluteUrl(m[1].trim(), baseUrl);
      if (href) return href;
    }
  }
  return null;
}

function parseIsoDuration(duration: string | undefined): number | null {
  if (!duration) return null;
  const match = duration.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return null;
  const hours = parseInt(match[1] || "0", 10);
  const minutes = parseInt(match[2] || "0", 10);
  return hours * 60 + minutes;
}

function parseServings(yield_: unknown): number {
  if (typeof yield_ === "number") return yield_;
  if (typeof yield_ === "string") {
    const num = parseInt(yield_.replace(/\D/g, ""), 10);
    return isNaN(num) ? 4 : num;
  }
  if (Array.isArray(yield_) && yield_.length > 0) return parseServings(yield_[0]);
  return 4;
}

function parseIngredient(raw: string): { name: string; quantity: number | null; unit: string } {
  const cleaned = raw.trim();
  const match = cleaned.match(/^([\d./½¼¾⅓⅔⅛]+)\s*(cups?|tbsps?|tsps?|tablespoons?|teaspoons?|oz|ounces?|lbs?|pounds?|g|grams?|kg|ml|liters?|litres?|pieces?|cloves?|pinch|dash|bunch|slices?|can|cans|dl)?\s*(.+)/i);
  if (match) {
    let q = match[1].replace("½", ".5").replace("¼", ".25").replace("¾", ".75").replace("⅓", ".33").replace("⅔", ".67").replace("⅛", ".125");
    if (q.includes("/")) {
      const [n, d] = q.split("/");
      q = String(parseFloat(n) / parseFloat(d));
    }
    return {
      quantity: parseFloat(q) || null,
      unit: (match[2] || "").toLowerCase(),
      name: match[3].trim(),
    };
  }
  return { quantity: null, unit: "", name: cleaned };
}

function jsonLdTypeIsRecipe(item: Record<string, unknown>): boolean {
  const t = item["@type"];
  if (t === "Recipe") return true;
  if (Array.isArray(t)) return t.includes("Recipe");
  return false;
}

function extractJsonLd(html: string): Record<string, unknown> | null {
  const scriptRegex = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = scriptRegex.exec(html)) !== null) {
    try {
      const data = JSON.parse(match[1]);

      if (Array.isArray(data)) {
        const recipe = data.find((item: Record<string, unknown>) => jsonLdTypeIsRecipe(item));
        if (recipe) return recipe;
      }

      if (data["@graph"] && Array.isArray(data["@graph"])) {
        const recipe = data["@graph"].find((item: Record<string, unknown>) => jsonLdTypeIsRecipe(item));
        if (recipe) return recipe;
      }

      if (jsonLdTypeIsRecipe(data as Record<string, unknown>)) return data as Record<string, unknown>;
    } catch {
      continue;
    }
  }
  return null;
}

function parseRecipeFromJsonLd(data: Record<string, unknown>, sourceUrl: string): ParsedRecipe {
  const ingredientsList = (data.recipeIngredient as string[] | undefined) ?? [];
  const rawInstructions = data.recipeInstructions;

  let sections: ParsedRecipe["sections"] = [];

  if (Array.isArray(rawInstructions)) {
    const hasSections = rawInstructions.some(
      (item: Record<string, unknown>) => item["@type"] === "HowToSection"
    );

    if (hasSections) {
      sections = rawInstructions.map((section: Record<string, unknown>) => ({
        title: (section.name as string) || null,
        ingredients: [],
        steps: ((section.itemListElement as Array<Record<string, unknown>>) ?? []).map(
          (step) => ({ instruction: (step.text as string) || String(step) })
        ),
      }));
      if (sections.length > 0) {
        sections[0].ingredients = ingredientsList.map(parseIngredient);
      }
    } else {
      const steps = rawInstructions.map((item: Record<string, unknown> | string) => ({
        instruction: typeof item === "string" ? item : ((item.text as string) || String(item)),
      }));
      sections = [{
        title: null,
        ingredients: ingredientsList.map(parseIngredient),
        steps,
      }];
    }
  } else {
    sections = [{
      title: null,
      ingredients: ingredientsList.map(parseIngredient),
      steps: typeof rawInstructions === "string"
        ? [{ instruction: rawInstructions }]
        : [],
    }];
  }

  const imageFromLd = extractRecipeImageUrl(data, sourceUrl);

  return {
    title: (data.name as string) || "Imported Recipe",
    description: (data.description as string) || "",
    servings: parseServings(data.recipeYield),
    prepTimeMinutes: parseIsoDuration(data.prepTime as string | undefined),
    cookTimeMinutes: parseIsoDuration(data.cookTime as string | undefined),
    sourceUrl,
    imageUrl: imageFromLd,
    sections,
  };
}

export async function POST(request: NextRequest) {
  const requestId = randomUUID();
  const { userId, ip } = await requireApiUser(request);
  if (!userId) {
    return NextResponse.json(
      { error: "Unauthorized", requestId },
      { status: 401 }
    );
  }

  const userLimit = applyRateLimit({
    scope: "import-recipe:user",
    identifier: userId,
    limit: 20,
    windowMs: 60_000,
  });
  const ipLimit = applyRateLimit({
    scope: "import-recipe:ip",
    identifier: ip,
    limit: 60,
    windowMs: 60_000,
  });
  if (!userLimit.allowed || !ipLimit.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please try again shortly.", requestId },
      { status: 429 }
    );
  }

  const { url } = await request.json();

  if (!url || typeof url !== "string") {
    return NextResponse.json({ error: "URL is required", requestId }, { status: 400 });
  }

  try {
    const parsed = new URL(url);
    if (!(await isSafePublicHttpUrl(parsed.href, { requireHttps: true }))) {
      return NextResponse.json(
        { error: "URL is not allowed for import", requestId },
        { status: 400 }
      );
    }
  } catch {
    return NextResponse.json({ error: "Invalid URL", requestId }, { status: 400 });
  }

  try {
    let currentUrl = url;
    let redirects = 0;
    let response: Response | null = null;

    while (true) {
      if (!(await isSafePublicHttpUrl(currentUrl, { requireHttps: true }))) {
        return NextResponse.json(
          { error: "URL is not allowed for import", requestId },
          { status: 400 }
        );
      }

      response = await fetch(currentUrl, {
        headers: {
          "User-Agent": "SpiceAndAdvice/1.0 RecipeImporter",
          Accept: "text/html",
        },
        redirect: "manual",
        signal: AbortSignal.timeout(10_000),
      });

      if (response.status >= 300 && response.status < 400) {
        if (redirects >= MAX_REDIRECTS) {
          return NextResponse.json(
            { error: "Too many redirects while importing URL", requestId },
            { status: 422 }
          );
        }
        redirects += 1;
        const location = response.headers.get("location");
        if (!location) {
          return NextResponse.json(
            { error: "Import URL redirect is invalid", requestId },
            { status: 422 }
          );
        }
        currentUrl = new URL(location, currentUrl).href;
        continue;
      }

      break;
    }

    if (!response || !response.ok) {
      return NextResponse.json(
        { error: `Failed to fetch URL: ${response?.status ?? 0}`, requestId },
        { status: 422 }
      );
    }

    const lenHeader = response.headers.get("content-length");
    if (lenHeader) {
      const bytes = Number.parseInt(lenHeader, 10);
      if (Number.isFinite(bytes) && bytes > MAX_HTML_BYTES) {
        return NextResponse.json(
          { error: "Import page is too large to process", requestId },
          { status: 422 }
        );
      }
    }

    const html = await response.text();
    if (html.length > MAX_HTML_BYTES) {
      return NextResponse.json(
        { error: "Import page is too large to process", requestId },
        { status: 422 }
      );
    }
    const jsonLd = extractJsonLd(html);

    if (!jsonLd) {
      return NextResponse.json(
        { error: "No recipe data found on this page", requestId },
        { status: 422 }
      );
    }

    let recipe = parseRecipeFromJsonLd(jsonLd, url);
    if (!recipe.imageUrl) {
      const og = extractSocialPreviewImage(html, url);
      recipe = { ...recipe, imageUrl: og };
    }
    return NextResponse.json({ recipe, requestId });
  } catch (err) {
    logApi("error", "import_recipe_failed", {
      requestId,
      userId,
      ip,
      route: "/api/import-recipe",
      error: err instanceof Error ? err.message : "unknown_error",
    });
    return NextResponse.json(
      { error: "Failed to import recipe from URL", requestId },
      { status: 500 }
    );
  }
}
