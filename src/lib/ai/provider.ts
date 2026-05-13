import { createAnthropicDirectProvider } from "./anthropic-direct";
import { createBedrockProvider } from "./bedrock";
import { AiProvider, AiProviderName } from "./types";

const DEFAULT_ANTHROPIC_MODEL = "claude-sonnet-4-20250514";
const DEFAULT_BEDROCK_MODEL = "us.anthropic.claude-sonnet-4-5-20250929-v1:0";
const DEFAULT_AWS_REGION = "us-west-2";

function resolveProviderName(): AiProviderName {
  const raw = (process.env.AI_PROVIDER ?? "anthropic").trim().toLowerCase();
  if (raw === "bedrock") return "bedrock";
  if (raw === "anthropic" || raw === "") return "anthropic";
  throw new Error(
    `Unknown AI_PROVIDER "${raw}". Use "anthropic" or "bedrock".`,
  );
}

/**
 * Returns the AI provider chosen by env config.
 *
 * Behavior is additive and backwards compatible:
 *   - AI_PROVIDER unset or "anthropic" -> direct Anthropic API (default).
 *   - AI_PROVIDER=bedrock -> Anthropic Claude via Amazon Bedrock Converse.
 *
 * Each provider validates its own required env vars at construction time.
 * Callers should construct the provider once per request handler invocation.
 */
export function getAiProvider(): AiProvider {
  const name = resolveProviderName();

  if (name === "bedrock") {
    return createBedrockProvider({
      region: process.env.AWS_REGION ?? DEFAULT_AWS_REGION,
      modelId: process.env.BEDROCK_MODEL_ID ?? DEFAULT_BEDROCK_MODEL,
    });
  }

  return createAnthropicDirectProvider({
    apiKey: process.env.ANTHROPIC_API_KEY ?? "",
    model: process.env.ANTHROPIC_MODEL ?? DEFAULT_ANTHROPIC_MODEL,
  });
}

export { AiProviderError } from "./types";
export type {
  AiProvider,
  AiProviderName,
  AiChatRequest,
  AiChatResult,
  AiMessage,
  AiContentBlock,
  AiTextBlock,
  AiImageBlock,
} from "./types";
