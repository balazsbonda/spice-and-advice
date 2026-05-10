import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { randomUUID } from "crypto";
import { getClientIp } from "@/lib/security/request";
import { applyRateLimit } from "@/lib/security/rate-limit";
import { logApi } from "@/lib/observability/logger";

interface RecipeImprovement {
  summary: string;
  flavor: string[];
  technique: string[];
  substitutions: Array<{ from: string; to: string; reason: string }>;
}

const IMPROVE_SYSTEM = `You are an experienced chef and culinary instructor. A home cook shares a recipe and wants practical, safe suggestions.

Return ONLY valid JSON (no markdown fences, no commentary) with this exact shape:
{
  "summary": "2-4 sentences: overall strengths and one high-level improvement direction",
  "flavor": ["short tip", "..."],
  "technique": ["short tip", "..."],
  "substitutions": [{ "from": "ingredient or element", "to": "alternative", "reason": "brief reason" }]
}

Rules:
- Be constructive and specific to THIS recipe; avoid generic filler.
- Keep each array item one sentence or less when possible.
- substitutions: only food-safe, common alternatives; max 6 entries.
- flavor and technique: max 5 items each.
- Match the recipe's language when possible (if the recipe is not in English, respond in that language).
- Do not invent ingredients or steps not implied by the recipe.`;
const REQUEST_TIMEOUT_MS = 25_000;

function buildRecipePayload(recipe: {
  title: string;
  description: string | null;
  servings: number;
  prep_time_minutes: number | null;
  cook_time_minutes: number | null;
  recipe_sections: Array<{
    title: string | null;
    recipe_ingredients: Array<{
      name: string;
      quantity: number | null;
      unit: string | null;
    }>;
    recipe_steps: Array<{ step_number: number; instruction: string }>;
  }>;
}): string {
  const lines: string[] = [
    `Title: ${recipe.title}`,
    recipe.description ? `Description: ${recipe.description}` : "",
    `Servings: ${recipe.servings}`,
    recipe.prep_time_minutes != null
      ? `Prep (min): ${recipe.prep_time_minutes}`
      : "",
    recipe.cook_time_minutes != null
      ? `Cook (min): ${recipe.cook_time_minutes}`
      : "",
  ].filter(Boolean);

  for (const section of recipe.recipe_sections) {
    if (section.title) lines.push(`\n## ${section.title}`);
    if (section.recipe_ingredients.length) {
      lines.push("Ingredients:");
      for (const ing of section.recipe_ingredients) {
        const q =
          ing.quantity != null
            ? `${ing.quantity}${ing.unit ? ` ${ing.unit}` : ""}`
            : "";
        lines.push(`- ${q} ${ing.name}`.trim());
      }
    }
    if (section.recipe_steps.length) {
      lines.push("Steps:");
      for (const st of section.recipe_steps.sort(
        (a, b) => a.step_number - b.step_number
      )) {
        lines.push(`${st.step_number}. ${st.instruction}`);
      }
    }
  }

  return lines.join("\n");
}

export async function POST(request: NextRequest) {
  const requestId = randomUUID();
  const ip = getClientIp(request);
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "Recipe suggestions are not configured. Set ANTHROPIC_API_KEY." },
      { status: 503 }
    );
  }

  let recipeId: string;
  try {
    const body = await request.json();
    recipeId = body.recipeId;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!recipeId || typeof recipeId !== "string") {
    return NextResponse.json({ error: "Missing recipeId" }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userLimit = applyRateLimit({
    scope: "recipe-improve:user",
    identifier: user.id,
    limit: 12,
    windowMs: 60_000,
  });
  const ipLimit = applyRateLimit({
    scope: "recipe-improve:ip",
    identifier: ip,
    limit: 40,
    windowMs: 60_000,
  });
  if (!userLimit.allowed || !ipLimit.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please try again shortly." },
      { status: 429 }
    );
  }

  const { data: recipe, error } = await supabase
    .from("recipes")
    .select(
      `
      id,
      title,
      description,
      servings,
      prep_time_minutes,
      cook_time_minutes,
      recipe_sections(
        title,
        sort_order,
        recipe_ingredients(name, quantity, unit, sort_order),
        recipe_steps(step_number, instruction)
      )
    `
    )
    .eq("id", recipeId)
    .single();

  if (error || !recipe) {
    logApi("warn", "recipe_improve_recipe_not_found", {
      requestId,
      userId: user.id,
      ip,
      error: error?.message,
    });
    return NextResponse.json(
      { error: "Recipe not found or not accessible" },
      { status: 404 }
    );
  }

  const sections = [...recipe.recipe_sections].sort(
    (a, b) => a.sort_order - b.sort_order
  );
  const normalized = {
    title: recipe.title,
    description: recipe.description,
    servings: recipe.servings,
    prep_time_minutes: recipe.prep_time_minutes,
    cook_time_minutes: recipe.cook_time_minutes,
    recipe_sections: sections.map((s) => ({
      title: s.title,
      recipe_ingredients: [...s.recipe_ingredients].sort(
        (a, b) => a.sort_order - b.sort_order
      ),
      recipe_steps: [...s.recipe_steps],
    })),
  };

  const userMessage = buildRecipePayload(normalized);

  try {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 2048,
        system: IMPROVE_SYSTEM,
        messages: [
          {
            role: "user",
            content: userMessage,
          },
        ],
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (!response.ok) {
      logApi("error", "recipe_improve_upstream_error", {
        requestId,
        userId: user.id,
        ip,
        status: response.status,
      });
      return NextResponse.json(
        { error: "Could not generate suggestions right now" },
        { status: 502 }
      );
    }

    const data = await response.json();
    const text = data.content?.[0]?.text as string | undefined;
    if (!text) {
      logApi("warn", "recipe_improve_empty_content", {
        requestId,
        userId: user.id,
        ip,
      });
      return NextResponse.json(
        { error: "No response from AI" },
        { status: 502 }
      );
    }

    const cleaned = text
      .replace(/```json\n?/g, "")
      .replace(/```\n?/g, "")
      .trim();
    const parsed = JSON.parse(cleaned) as RecipeImprovement;

    if (
      typeof parsed.summary !== "string" ||
      !Array.isArray(parsed.flavor) ||
      !Array.isArray(parsed.technique) ||
      !Array.isArray(parsed.substitutions)
    ) {
      logApi("warn", "recipe_improve_invalid_shape", {
        requestId,
        userId: user.id,
        ip,
      });
      return NextResponse.json(
        { error: "Unexpected AI response format" },
        { status: 502 }
      );
    }

    return NextResponse.json({ suggestions: parsed, requestId });
  } catch (e) {
    logApi("error", "recipe_improve_failed", {
      requestId,
      userId: user.id,
      ip,
      error: e instanceof Error ? e.message : "unknown_error",
    });
    return NextResponse.json(
      { error: "Failed to process suggestions" },
      { status: 500 }
    );
  }
}
