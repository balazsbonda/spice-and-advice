import {
  BedrockRuntimeClient,
  ConverseCommand,
  type ContentBlock,
  type Message,
  type SystemContentBlock,
  type ImageFormat,
} from "@aws-sdk/client-bedrock-runtime";

import {
  AiChatRequest,
  AiChatResult,
  AiContentBlock,
  AiImageMediaType,
  AiMessage,
  AiProvider,
  AiProviderError,
} from "./types";

interface BedrockConfig {
  /** AWS region (defaults from env). */
  region: string;
  /** Bedrock model id or inference-profile id. */
  modelId: string;
}

/**
 * Bedrock image formats accepted by the Converse API.
 * HEIC and AVIF are NOT supported by Bedrock today, even though the app's
 * upload pipeline can ingest them. We surface a clear error in that case.
 */
const MEDIA_TYPE_TO_BEDROCK_FORMAT: Partial<
  Record<AiImageMediaType, ImageFormat>
> = {
  "image/jpeg": "jpeg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

function base64ToBytes(b64: string): Uint8Array {
  return Uint8Array.from(Buffer.from(b64, "base64"));
}

function toBedrockContent(blocks: AiContentBlock[]): ContentBlock[] {
  return blocks.map<ContentBlock>((block) => {
    if (block.type === "text") {
      return { text: block.text };
    }

    const format = MEDIA_TYPE_TO_BEDROCK_FORMAT[block.source.media_type];
    if (!format) {
      throw new AiProviderError(
        `Bedrock does not support image format ${block.source.media_type}. ` +
          `Convert to JPEG, PNG, WEBP, or GIF before sending.`,
      );
    }

    return {
      image: {
        format,
        source: { bytes: base64ToBytes(block.source.data) },
      },
    };
  });
}

function toBedrockMessages(messages: AiMessage[]): Message[] {
  return messages.map<Message>((m) => ({
    role: m.role,
    content:
      typeof m.content === "string"
        ? [{ text: m.content }]
        : toBedrockContent(m.content),
  }));
}

/**
 * Calls Anthropic Claude models via Amazon Bedrock's Converse API.
 *
 * Authentication uses the AWS SDK default credential chain, which resolves
 * (in order): env vars (AWS_ACCESS_KEY_ID/AWS_SECRET_ACCESS_KEY/AWS_SESSION_TOKEN),
 * SSO/profile (AWS_PROFILE + ~/.aws/sso cache), shared credentials file,
 * container roles, and EC2/ECS instance roles. We do not handle credentials
 * directly here.
 */
export function createBedrockProvider(config: BedrockConfig): AiProvider {
  if (!config.modelId) {
    throw new Error("BEDROCK_MODEL_ID is required for the bedrock provider");
  }
  if (!config.region) {
    throw new Error("AWS_REGION is required for the bedrock provider");
  }

  const client = new BedrockRuntimeClient({ region: config.region });

  return {
    name: "bedrock",
    async chat(req: AiChatRequest): Promise<AiChatResult> {
      const system: SystemContentBlock[] | undefined = req.system
        ? [{ text: req.system }]
        : undefined;

      const command = new ConverseCommand({
        modelId: config.modelId,
        system,
        messages: toBedrockMessages(req.messages),
        inferenceConfig: {
          maxTokens: req.maxTokens,
        },
      });

      let response;
      try {
        response = await client.send(command, {
          abortSignal: AbortSignal.timeout(req.timeoutMs),
        });
      } catch (err) {
        const isAccessDenied =
          err != null &&
          typeof err === "object" &&
          "name" in err &&
          (err as { name?: string }).name === "AccessDeniedException";
        const isThrottled =
          err != null &&
          typeof err === "object" &&
          "name" in err &&
          (err as { name?: string }).name === "ThrottlingException";

        throw new AiProviderError(
          isAccessDenied
            ? "Bedrock access denied (check IAM permissions and model access)"
            : "Bedrock request failed",
          {
            retryable: isThrottled,
            cause: err,
          },
        );
      }

      const blocks = response.output?.message?.content ?? [];
      const text = blocks
        .map((b) => (b as { text?: string }).text)
        .filter((t): t is string => typeof t === "string" && t.length > 0)
        .join("");

      if (!text) {
        throw new AiProviderError("Bedrock returned empty content");
      }

      return {
        text,
        usage: {
          inputTokens: response.usage?.inputTokens ?? 0,
          outputTokens: response.usage?.outputTokens ?? 0,
        },
        modelId: config.modelId,
        provider: "bedrock",
      };
    },
  };
}
