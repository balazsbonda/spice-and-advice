/**
 * Live smoke test mirroring src/lib/ai/bedrock.ts.
 *
 * We deliberately re-implement the Bedrock call here (a few lines) instead
 * of importing from src/, to avoid path-alias / ESM resolution drift between
 * Next's bundler and a one-off `tsx` script. Keep this in sync with
 * src/lib/ai/bedrock.ts if that file changes shape.
 *
 * Usage (from repo root):
 *   AI_PROVIDER=bedrock AWS_PROFILE=claude AWS_REGION=us-west-2 \
 *     npx tsx scripts/smoke-bedrock.mts
 */
import {
  BedrockRuntimeClient,
  ConverseCommand,
} from "@aws-sdk/client-bedrock-runtime";

const region = process.env.AWS_REGION ?? "us-west-2";
const modelId =
  process.env.BEDROCK_MODEL_ID ??
  "us.anthropic.claude-sonnet-4-5-20250929-v1:0";

const FAKE_RECIPE = `Title: Test Tomato Soup
Servings: 2

Ingredients:
- 400 g canned tomatoes
- 1 onion
- 2 cloves garlic
- 200 ml vegetable stock
- 1 tbsp olive oil
- salt, pepper

Steps:
1. Sweat the onion and garlic in olive oil for 4 minutes.
2. Add tomatoes and stock, simmer 15 minutes.
3. Blend until smooth, season to taste.`;

const SYSTEM = `You are a chef. Reply with strict JSON: {"summary": string, "tip": string}. No markdown.`;

async function main() {
  console.log(
    `[smoke] region=${region} modelId=${modelId} profile=${process.env.AWS_PROFILE ?? "(default chain)"}`,
  );

  const client = new BedrockRuntimeClient({ region });
  const command = new ConverseCommand({
    modelId,
    system: [{ text: SYSTEM }],
    messages: [{ role: "user", content: [{ text: FAKE_RECIPE }] }],
    inferenceConfig: { maxTokens: 256 },
  });

  const start = Date.now();
  const response = await client.send(command, {
    abortSignal: AbortSignal.timeout(30_000),
  });
  const elapsed = Date.now() - start;

  const text = (response.output?.message?.content ?? [])
    .map((b) => (b as { text?: string }).text)
    .filter((t): t is string => typeof t === "string" && t.length > 0)
    .join("");

  console.log(
    JSON.stringify(
      {
        elapsedMs: elapsed,
        usage: response.usage,
        stopReason: response.stopReason,
        textPreview: text.slice(0, 400),
      },
      null,
      2,
    ),
  );
}

main().catch((err) => {
  console.error("[smoke] FAILED:", err?.name, err?.message);
  if (err?.$metadata) {
    console.error("[smoke] $metadata:", JSON.stringify(err.$metadata));
  }
  process.exit(1);
});
