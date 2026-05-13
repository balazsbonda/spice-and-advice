import {
  AiChatRequest,
  AiChatResult,
  AiProvider,
  AiProviderError,
} from "./types";

const ANTHROPIC_URL = "https://api.anthropic.com/v1/messages";
const ANTHROPIC_VERSION = "2023-06-01";

interface AnthropicDirectConfig {
  apiKey: string;
  model: string;
}

/**
 * Calls the Anthropic Messages API directly. This preserves the exact
 * behavior the app had before the provider abstraction was introduced.
 */
export function createAnthropicDirectProvider(
  config: AnthropicDirectConfig,
): AiProvider {
  if (!config.apiKey) {
    throw new Error("ANTHROPIC_API_KEY is required for the anthropic provider");
  }
  if (!config.model) {
    throw new Error("Anthropic model id is required");
  }

  return {
    name: "anthropic",
    async chat(req: AiChatRequest): Promise<AiChatResult> {
      let response: Response;
      try {
        response = await fetch(ANTHROPIC_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-api-key": config.apiKey,
            "anthropic-version": ANTHROPIC_VERSION,
          },
          body: JSON.stringify({
            model: config.model,
            max_tokens: req.maxTokens,
            system: req.system,
            messages: req.messages,
          }),
          signal: AbortSignal.timeout(req.timeoutMs),
        });
      } catch (err) {
        throw new AiProviderError("Anthropic request failed", {
          retryable: true,
          cause: err,
        });
      }

      if (!response.ok) {
        throw new AiProviderError("Anthropic returned non-2xx", {
          upstreamStatus: response.status,
          retryable: response.status >= 500 || response.status === 429,
        });
      }

      const data = (await response.json()) as {
        content?: Array<{ type: string; text?: string }>;
        usage?: { input_tokens?: number; output_tokens?: number };
      };

      const text = data.content
        ?.filter((b) => b.type === "text" && typeof b.text === "string")
        .map((b) => b.text!)
        .join("")
        ?? "";

      if (!text) {
        throw new AiProviderError("Anthropic returned empty content", {
          upstreamStatus: response.status,
        });
      }

      return {
        text,
        usage: {
          inputTokens: data.usage?.input_tokens ?? 0,
          outputTokens: data.usage?.output_tokens ?? 0,
        },
        modelId: config.model,
        provider: "anthropic",
      };
    },
  };
}
