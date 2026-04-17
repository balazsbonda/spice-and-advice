import { NextRequest, NextResponse } from "next/server";
import type { ImportedRecipePayload } from "@/lib/import-recipe-types";
import type { ImportPhotoMode } from "@/lib/import-recipe-types";

interface ModelEnvelope {
  recipe: ImportedRecipePayload;
  parsingNotes?: string[];
  rawTranscript?: string | null;
  fieldConfidence?: Record<string, string> | null;
}

const MAX_PHOTOS = 5;
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB per file

function buildPrompt(
  mode: ImportPhotoMode,
  localeHint: string | null,
  unitPreference: string | null
): string {
  const localeLine = localeHint
    ? `The user indicated document language / locale hint: "${localeHint}". Use it for abbreviations and for rawTranscript. Recipe text must stay in that language (do not translate).\n`
    : "";
  const unitLine = unitPreference
    ? `The user prefers "${unitPreference}" units when amounts are ambiguous; otherwise keep units as written.\n`
    : "";

  const handwritingBlock =
    mode === "handwriting"
      ? `Handwriting-specific rules:
- Prioritise faithful transcription in rawTranscript (reading order, line breaks as \\n).
- For structured fields, interpret abbreviations common in home cookbooks (HU: ek, kk, bö, dkg, dl; EN: tsp, tbsp, c).
- If a word is illegible, write [?] in rawTranscript and make your best guess in structured fields; add a parsingNote explaining.
- Ignore crossed-out lines unless they are the only readable version.
- Marginal notes: merge into the nearest section or mention in parsingNotes if unclear.
`
      : `Printed / screenshot rules:
- Respect columns and numbered steps as printed.
- rawTranscript should still contain full visible text in reading order.
`;

  return `You are an expert recipe extraction assistant for home cooks digitising recipe books.

${localeLine}${unitLine}
${handwritingBlock}

Carefully analyse all provided images — they may show different pages or sections of the SAME recipe. Combine information from all images into one structured recipe.

Return ONLY valid JSON (no markdown fences, no explanation) with this exact top-level structure:
{
  "recipe": {
    "title": "Recipe name",
    "description": "Brief description if visible, otherwise empty string",
    "servings": 4,
    "prepTimeMinutes": null,
    "cookTimeMinutes": null,
    "sections": [
      {
        "title": null,
        "ingredients": [
          { "name": "ingredient name", "quantity": 2.0, "unit": "cups" }
        ],
        "steps": [
          { "instruction": "Step description" }
        ]
      }
    ]
  },
  "parsingNotes": ["Short bullet for anything uncertain or merged from margins"],
  "rawTranscript": "Plain text: everything you read from the images in order, or empty string if truly none",
  "fieldConfidence": {
    "title": "high",
    "ingredients": "medium",
    "steps": "high",
    "overall": "medium"
  }
}

fieldConfidence values must be one of: "high", "medium", "low" per key you find useful (at least "overall").

Recipe object rules:
- If distinct handwritten sections (e.g. "Mártás", "Sütés"), use multiple sections with titles
- If no sections, one section with title: null
- quantity: number or null; unit: string or empty string
- servings default 4 if missing
- prepTimeMinutes / cookTimeMinutes in minutes or null
- Do NOT translate the recipe language
- Maintain ingredient and step order as in the source`;
}

function resolveMediaType(mimeType: string): string {
  const supported: Record<string, string> = {
    "image/jpeg": "image/jpeg",
    "image/jpg": "image/jpeg",
    "image/png": "image/png",
    "image/webp": "image/webp",
    "image/gif": "image/gif",
  };
  return supported[mimeType] ?? "image/jpeg";
}

function normalizeRecipe(raw: ImportedRecipePayload): ImportedRecipePayload {
  const title = String(raw.title ?? "").trim() || "Untitled recipe";
  return {
    title,
    description: raw.description ?? "",
    servings: typeof raw.servings === "number" && raw.servings > 0 ? raw.servings : 4,
    prepTimeMinutes:
      typeof raw.prepTimeMinutes === "number" ? raw.prepTimeMinutes : null,
    cookTimeMinutes:
      typeof raw.cookTimeMinutes === "number" ? raw.cookTimeMinutes : null,
    sourceUrl: "",
    sections: Array.isArray(raw.sections)
      ? raw.sections.map((s) => ({
          title: s.title ?? null,
          ingredients: Array.isArray(s.ingredients)
            ? s.ingredients.map((i) => ({
                name: String(i.name ?? ""),
                quantity:
                  typeof i.quantity === "number"
                    ? i.quantity
                    : i.quantity != null
                      ? Number(i.quantity)
                      : null,
                unit: String(i.unit ?? ""),
              }))
            : [],
          steps: Array.isArray(s.steps)
            ? s.steps.map((st) => ({
                instruction: String(st.instruction ?? ""),
              }))
            : [],
        }))
      : [],
  };
}

function parseModelJson(cleaned: string): ModelEnvelope {
  const parsed = JSON.parse(cleaned) as unknown;

  if (
    parsed &&
    typeof parsed === "object" &&
    "recipe" in parsed &&
    parsed.recipe &&
    typeof parsed.recipe === "object"
  ) {
    const p = parsed as ModelEnvelope;
    return {
      recipe: normalizeRecipe(p.recipe as ImportedRecipePayload),
      parsingNotes: Array.isArray(p.parsingNotes)
        ? p.parsingNotes.map(String)
        : [],
      rawTranscript:
        typeof p.rawTranscript === "string" ? p.rawTranscript : null,
      fieldConfidence:
        p.fieldConfidence &&
        typeof p.fieldConfidence === "object" &&
        !Array.isArray(p.fieldConfidence)
          ? (p.fieldConfidence as Record<string, string>)
          : null,
    };
  }

  const legacy = parsed as ImportedRecipePayload;
  return {
    recipe: normalizeRecipe(legacy),
    parsingNotes: [],
    rawTranscript: null,
    fieldConfidence: null,
  };
}

export async function POST(request: NextRequest) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "Photo import is not configured. Set ANTHROPIC_API_KEY." },
      { status: 503 }
    );
  }

  const formData = await request.formData();

  const importModeRaw = formData.get("importMode");
  const importMode: ImportPhotoMode =
    importModeRaw === "handwriting" ? "handwriting" : "printed";

  const localeHint =
    typeof formData.get("localeHint") === "string"
      ? (formData.get("localeHint") as string).trim() || null
      : null;
  const unitPreference =
    typeof formData.get("unitPreference") === "string"
      ? (formData.get("unitPreference") as string).trim() || null
      : null;

  const files: File[] = [];
  for (const [key, value] of formData.entries()) {
    if (key === "photo" && value instanceof File) {
      files.push(value);
    }
  }

  if (files.length === 0) {
    return NextResponse.json({ error: "No photos provided" }, { status: 400 });
  }

  if (files.length > MAX_PHOTOS) {
    return NextResponse.json(
      { error: `Maximum ${MAX_PHOTOS} photos allowed` },
      { status: 400 }
    );
  }

  const imageContents: Array<{
    type: "image";
    source: { type: "base64"; media_type: string; data: string };
  }> = [];

  for (const file of files) {
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "Each photo must be under 10 MB" },
        { status: 400 }
      );
    }
    const bytes = await file.arrayBuffer();
    const base64 = Buffer.from(bytes).toString("base64");
    imageContents.push({
      type: "image",
      source: {
        type: "base64",
        media_type: resolveMediaType(file.type),
        data: base64,
      },
    });
  }

  const userPrompt = buildPrompt(importMode, localeHint, unitPreference);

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
        max_tokens: 4096,
        messages: [
          {
            role: "user",
            content: [...imageContents, { type: "text", text: userPrompt }],
          },
        ],
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      console.error("Claude API error:", err);
      return NextResponse.json(
        { error: "Failed to analyze photo" },
        { status: 502 }
      );
    }

    const data = await response.json();
    const text = data.content?.[0]?.text as string | undefined;

    if (!text) {
      return NextResponse.json(
        { error: "No response from AI" },
        { status: 502 }
      );
    }

    const cleaned = text
      .replace(/```json\n?/g, "")
      .replace(/```\n?/g, "")
      .trim();

    const envelope = parseModelJson(cleaned);
    envelope.recipe.sourceUrl = "";

    return NextResponse.json({
      recipe: envelope.recipe,
      parsingNotes: envelope.parsingNotes,
      rawTranscript: envelope.rawTranscript,
      fieldConfidence: envelope.fieldConfidence,
      importMode,
    });
  } catch (err) {
    console.error("Photo import error:", err);
    return NextResponse.json(
      { error: "Failed to process photo" },
      { status: 500 }
    );
  }
}
