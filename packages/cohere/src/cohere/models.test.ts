import { describe, expect, it } from "vitest";
import {
  buildCohereModels,
  FALLBACK_COHERE_MODELS,
  fetchCohereModels,
} from "./models";

const knownModels = [
  ["command-a-plus-05-2026", 2.5, 10, 64000],
  ["command-a-03-2025", 2.5, 10, 8000],
  ["command-a-reasoning-08-2025", 2.5, 10, 32000],
  ["command-a-vision-07-2025", 2.5, 10, 8000],
  ["command-r-plus-08-2024", 2.5, 10, 4000],
  ["command-a-translate-08-2025", 2.5, 10, 8000],
  ["command-r-08-2024", 0.15, 0.6, 4000],
  ["command-r7b-12-2024", 0.0375, 0.15, 4000],
  ["command-r7b-arabic-02-2025", 0.0375, 0.15, 4000],
  ["north-mini-code-1-0", 0, 0, 64000],
] as const;

describe("Cohere models", () => {
  it("keeps hardcoded fallback models valid", () => {
    const ids = FALLBACK_COHERE_MODELS.map((model) => model.id);
    expect(new Set(ids).size).toBe(ids.length);

    for (const model of FALLBACK_COHERE_MODELS) {
      expect(model.id).toBeTruthy();
      expect(model.name).toBeTruthy();
      expect(model.input).toContain("text");
      expect(model.contextWindow).toBeGreaterThan(0);
      expect(model.maxTokens).toBeGreaterThan(0);
      expect(model.cost.input).toBeGreaterThanOrEqual(0);
      expect(model.cost.output).toBeGreaterThanOrEqual(0);
      expect(model.compat).toMatchObject({
        maxTokensField: "max_tokens",
        supportsUsageInStreaming: true,
      });
      if (model.reasoning) {
        expect(model.thinkingLevelMap).toEqual({
          off: "none",
          minimal: null,
          low: null,
          medium: "high",
          high: null,
          xhigh: null,
        });
      }
    }
  });

  it("applies known prices and output limits to listed models", () => {
    const models = buildCohereModels(
      knownModels.map(([name]) => ({ name, endpoints: ["chat"] })),
    );

    expect(models).toMatchObject(
      knownModels.map(([id, input, output, maxTokens]) => ({
        id,
        cost: { input, output },
        maxTokens,
      })),
    );
  });

  it("maps chat metadata and excludes models without a chat endpoint", () => {
    const models = buildCohereModels([
      {
        name: "test-vision",
        endpoints: ["chat"],
        context_length: 256000,
        features: ["vision", "reasoning"],
      },
      { name: "test-chat", endpoints: ["chat"] },
      { name: "test-embed", endpoints: ["embed"] },
    ]);

    expect(models).toMatchObject([
      {
        id: "test-vision",
        reasoning: true,
        input: ["text", "image"],
        contextWindow: 256000,
      },
      {
        id: "test-chat",
        reasoning: false,
        input: ["text"],
        contextWindow: 128000,
        maxTokens: 4000,
        cost: { input: 0, output: 0 },
      },
    ]);
  });

  it.skipIf(!process.env.COHERE_API_KEY)(
    "can fetch Cohere API models with COHERE_API_KEY",
    { timeout: 30000 },
    async () => {
      const models = await fetchCohereModels(process.env.COHERE_API_KEY ?? "");
      expect(models.length).toBeGreaterThan(0);
      expect(models.some((model) => model.id === "command-a-03-2025")).toBe(
        true,
      );
    },
  );
});
