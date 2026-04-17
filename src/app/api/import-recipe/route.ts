import { NextRequest, NextResponse } from "next/server";

interface ParsedRecipe {
  title: string;
  description: string;
  servings: number;
  prepTimeMinutes: number | null;
  cookTimeMinutes: number | null;
  sourceUrl: string;
  sections: Array<{
    title: string | null;
    ingredients: Array<{ name: string; quantity: number | null; unit: string }>;
    steps: Array<{ instruction: string }>;
  }>;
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

function extractJsonLd(html: string): Record<string, unknown> | null {
  const scriptRegex = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = scriptRegex.exec(html)) !== null) {
    try {
      const data = JSON.parse(match[1]);

      if (Array.isArray(data)) {
        const recipe = data.find((item: Record<string, unknown>) => item["@type"] === "Recipe");
        if (recipe) return recipe;
      }

      if (data["@graph"] && Array.isArray(data["@graph"])) {
        const recipe = data["@graph"].find((item: Record<string, unknown>) => item["@type"] === "Recipe");
        if (recipe) return recipe;
      }

      if (data["@type"] === "Recipe") return data;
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

  return {
    title: (data.name as string) || "Imported Recipe",
    description: (data.description as string) || "",
    servings: parseServings(data.recipeYield),
    prepTimeMinutes: parseIsoDuration(data.prepTime as string | undefined),
    cookTimeMinutes: parseIsoDuration(data.cookTime as string | undefined),
    sourceUrl,
    sections,
  };
}

export async function POST(request: NextRequest) {
  const { url } = await request.json();

  if (!url || typeof url !== "string") {
    return NextResponse.json({ error: "URL is required" }, { status: 400 });
  }

  try {
    new URL(url);
  } catch {
    return NextResponse.json({ error: "Invalid URL" }, { status: 400 });
  }

  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent": "SpiceAndAdvice/1.0 RecipeImporter",
        "Accept": "text/html",
      },
      signal: AbortSignal.timeout(10_000),
    });

    if (!response.ok) {
      return NextResponse.json(
        { error: `Failed to fetch URL: ${response.status}` },
        { status: 422 }
      );
    }

    const html = await response.text();
    const jsonLd = extractJsonLd(html);

    if (!jsonLd) {
      return NextResponse.json(
        { error: "No recipe data found on this page" },
        { status: 422 }
      );
    }

    const recipe = parseRecipeFromJsonLd(jsonLd, url);
    return NextResponse.json({ recipe });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
