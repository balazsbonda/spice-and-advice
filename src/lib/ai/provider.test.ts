import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getAiProvider, AiProviderError } from "./provider";

const ORIGINAL_ENV = { ...process.env };

beforeEach(() => {
  process.env = { ...ORIGINAL_ENV };
  delete process.env.AI_PROVIDER;
  delete process.env.ANTHROPIC_API_KEY;
  delete process.env.ANTHROPIC_MODEL;
  delete process.env.BEDROCK_MODEL_ID;
  delete process.env.AWS_REGION;
});

afterEach(() => {
  vi.restoreAllMocks();
  process.env = { ...ORIGINAL_ENV };
});

describe("getAiProvider env resolution", () => {
  it("defaults to anthropic when AI_PROVIDER is unset", () => {
    process.env.ANTHROPIC_API_KEY = "test-key";
    const provider = getAiProvider();
    expect(provider.name).toBe("anthropic");
  });

  it("returns bedrock when AI_PROVIDER=bedrock", () => {
    process.env.AI_PROVIDER = "bedrock";
    process.env.AWS_REGION = "us-west-2";
    const provider = getAiProvider();
    expect(provider.name).toBe("bedrock");
  });

  it("is case insensitive", () => {
    process.env.AI_PROVIDER = "BEDROCK";
    process.env.AWS_REGION = "us-west-2";
    expect(getAiProvider().name).toBe("bedrock");
  });

  it("rejects unknown providers", () => {
    process.env.AI_PROVIDER = "openai";
    expect(() => getAiProvider()).toThrow(/Unknown AI_PROVIDER/);
  });

  it("requires ANTHROPIC_API_KEY for the anthropic provider", () => {
    expect(() => getAiProvider()).toThrow(/ANTHROPIC_API_KEY/);
  });
});

describe("anthropic-direct provider", () => {
  beforeEach(() => {
    process.env.AI_PROVIDER = "anthropic";
    process.env.ANTHROPIC_API_KEY = "test-key";
  });

  it("posts to the messages endpoint with the configured model and headers", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(
        new Response(
          JSON.stringify({
            content: [{ type: "text", text: "hi" }],
            usage: { input_tokens: 5, output_tokens: 1 },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );

    const result = await getAiProvider().chat({
      requestId: "req-1",
      system: "sys",
      messages: [{ role: "user", content: "hello" }],
      maxTokens: 16,
      timeoutMs: 5_000,
    });

    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.anthropic.com/v1/messages");
    const headers = (init as RequestInit)?.headers as Record<string, string>;
    expect(headers["x-api-key"]).toBe("test-key");
    expect(headers["anthropic-version"]).toBe("2023-06-01");

    const body = JSON.parse((init as RequestInit).body as string);
    expect(body.model).toBe("claude-sonnet-4-20250514");
    expect(body.system).toBe("sys");
    expect(body.max_tokens).toBe(16);

    expect(result).toEqual({
      text: "hi",
      usage: { inputTokens: 5, outputTokens: 1 },
      modelId: "claude-sonnet-4-20250514",
      provider: "anthropic",
    });
  });

  it("wraps non-2xx responses in AiProviderError with upstreamStatus", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("rate limited", { status: 429 }),
    );

    await expect(
      getAiProvider().chat({
        requestId: "req-2",
        messages: [{ role: "user", content: "x" }],
        maxTokens: 1,
        timeoutMs: 1_000,
      }),
    ).rejects.toMatchObject({
      name: "AiProviderError",
      upstreamStatus: 429,
      retryable: true,
    });
  });

  it("throws AiProviderError when the response has no text content", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ content: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    await expect(
      getAiProvider().chat({
        requestId: "req-3",
        messages: [{ role: "user", content: "x" }],
        maxTokens: 1,
        timeoutMs: 1_000,
      }),
    ).rejects.toBeInstanceOf(AiProviderError);
  });
});

describe("bedrock provider", () => {
  beforeEach(() => {
    process.env.AI_PROVIDER = "bedrock";
    process.env.AWS_REGION = "us-west-2";
    process.env.BEDROCK_MODEL_ID =
      "us.anthropic.claude-sonnet-4-5-20250929-v1:0";
  });

  it("converts string messages to text content blocks and returns assistant text", async () => {
    const sendMock = vi.fn().mockResolvedValue({
      output: { message: { content: [{ text: "ok" }] } },
      usage: { inputTokens: 7, outputTokens: 2 },
    });
    const { BedrockRuntimeClient } = await import(
      "@aws-sdk/client-bedrock-runtime"
    );
    vi.spyOn(BedrockRuntimeClient.prototype, "send").mockImplementation(
      sendMock as never,
    );

    const result = await getAiProvider().chat({
      requestId: "req-b1",
      system: "sys",
      messages: [{ role: "user", content: "hello" }],
      maxTokens: 32,
      timeoutMs: 5_000,
    });

    expect(sendMock).toHaveBeenCalledOnce();
    const command = sendMock.mock.calls[0][0];
    expect(command.input.modelId).toBe(
      "us.anthropic.claude-sonnet-4-5-20250929-v1:0",
    );
    expect(command.input.system).toEqual([{ text: "sys" }]);
    expect(command.input.messages).toEqual([
      { role: "user", content: [{ text: "hello" }] },
    ]);
    expect(command.input.inferenceConfig).toEqual({ maxTokens: 32 });

    expect(result).toEqual({
      text: "ok",
      usage: { inputTokens: 7, outputTokens: 2 },
      modelId: "us.anthropic.claude-sonnet-4-5-20250929-v1:0",
      provider: "bedrock",
    });
  });

  it("translates a base64 jpeg image block to a Bedrock image bytes block", async () => {
    const sendMock = vi.fn().mockResolvedValue({
      output: { message: { content: [{ text: "got it" }] } },
      usage: { inputTokens: 1, outputTokens: 1 },
    });
    const { BedrockRuntimeClient } = await import(
      "@aws-sdk/client-bedrock-runtime"
    );
    vi.spyOn(BedrockRuntimeClient.prototype, "send").mockImplementation(
      sendMock as never,
    );

    const sampleBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
    const sampleB64 = Buffer.from(sampleBytes).toString("base64");

    await getAiProvider().chat({
      requestId: "req-b2",
      messages: [
        {
          role: "user",
          content: [
            {
              type: "image",
              source: { type: "base64", media_type: "image/jpeg", data: sampleB64 },
            },
            { type: "text", text: "describe" },
          ],
        },
      ],
      maxTokens: 16,
      timeoutMs: 5_000,
    });

    const command = sendMock.mock.calls[0][0];
    expect(command.input.messages[0].content).toHaveLength(2);
    const imgBlock = command.input.messages[0].content[0];
    expect(imgBlock.image.format).toBe("jpeg");
    expect(Array.from(imgBlock.image.source.bytes as Uint8Array)).toEqual(
      Array.from(sampleBytes),
    );
    expect(command.input.messages[0].content[1]).toEqual({ text: "describe" });
  });

  it("rejects unsupported image formats with a clear AiProviderError", async () => {
    const { BedrockRuntimeClient } = await import(
      "@aws-sdk/client-bedrock-runtime"
    );
    const sendMock = vi.fn();
    vi.spyOn(BedrockRuntimeClient.prototype, "send").mockImplementation(
      sendMock as never,
    );

    await expect(
      getAiProvider().chat({
        requestId: "req-b3",
        messages: [
          {
            role: "user",
            content: [
              {
                type: "image",
                source: {
                  type: "base64",
                  media_type: "image/heic",
                  data: "AAAA",
                },
              },
            ],
          },
        ],
        maxTokens: 16,
        timeoutMs: 5_000,
      }),
    ).rejects.toThrow(/does not support image format image\/heic/);
    expect(sendMock).not.toHaveBeenCalled();
  });

  it("converts AccessDeniedException into a non-retryable AiProviderError", async () => {
    const { BedrockRuntimeClient } = await import(
      "@aws-sdk/client-bedrock-runtime"
    );
    const denied = Object.assign(new Error("not allowed"), {
      name: "AccessDeniedException",
    });
    vi.spyOn(BedrockRuntimeClient.prototype, "send").mockImplementation(
      (() => Promise.reject(denied)) as never,
    );

    await expect(
      getAiProvider().chat({
        requestId: "req-b4",
        messages: [{ role: "user", content: "hi" }],
        maxTokens: 16,
        timeoutMs: 5_000,
      }),
    ).rejects.toMatchObject({
      name: "AiProviderError",
      retryable: false,
    });
  });
});
