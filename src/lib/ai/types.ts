/**
 * Shared message/content types for the AI provider abstraction.
 *
 * Modeled after Anthropic's Messages API content block shape so that callers
 * (recipe-improve, import-recipe-photo) keep a familiar payload structure.
 * The provider implementations translate this into their wire format.
 */

export type AiTextBlock = { type: "text"; text: string };

export type AiImageMediaType =
  | "image/jpeg"
  | "image/png"
  | "image/webp"
  | "image/gif"
  | "image/heic"
  | "image/avif";

export type AiImageBlock = {
  type: "image";
  source: {
    type: "base64";
    media_type: AiImageMediaType;
    data: string;
  };
};

export type AiContentBlock = AiTextBlock | AiImageBlock;

export type AiMessage = {
  role: "user" | "assistant";
  content: string | AiContentBlock[];
};

export interface AiChatRequest {
  /** System prompt (provider-agnostic). */
  system?: string;
  messages: AiMessage[];
  maxTokens: number;
  /** Hard timeout for the upstream call (ms). */
  timeoutMs: number;
  /** Used for log correlation only; never sent upstream. */
  requestId: string;
}

export interface AiUsage {
  inputTokens: number;
  outputTokens: number;
}

export interface AiChatResult {
  /** Concatenated text from the assistant response. */
  text: string;
  usage: AiUsage;
  /** Model identifier actually used (post-resolution). */
  modelId: string;
  /** Provider that served the request. */
  provider: AiProviderName;
}

export type AiProviderName = "anthropic" | "bedrock";

export interface AiProvider {
  readonly name: AiProviderName;
  chat(req: AiChatRequest): Promise<AiChatResult>;
}

/**
 * Thrown by provider implementations to signal upstream failures in a
 * provider-agnostic way. Callers convert this to an HTTP response.
 */
export class AiProviderError extends Error {
  readonly upstreamStatus?: number;
  readonly retryable: boolean;
  constructor(
    message: string,
    opts: { upstreamStatus?: number; retryable?: boolean; cause?: unknown } = {},
  ) {
    super(message);
    this.name = "AiProviderError";
    this.upstreamStatus = opts.upstreamStatus;
    this.retryable = opts.retryable ?? false;
    if (opts.cause !== undefined) {
      (this as { cause?: unknown }).cause = opts.cause;
    }
  }
}
