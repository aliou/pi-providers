import type {
  ExtensionAPI,
  ProviderConfig,
} from "@earendil-works/pi-coding-agent";
import { afterEach, describe, expect, it, vi } from "vitest";
import register from "./index";
import { POOLSIDE_MODELS_CACHE } from "./models";

type Refresh = NonNullable<ProviderConfig["refreshModels"]>;
type RefreshContext = Parameters<Refresh>[0];

const cachedModel = { ...POOLSIDE_MODELS_CACHE[0], id: "test/cached" };
const cachedEntry = { models: [cachedModel], checkedAt: 0 };
const fetchedModel = {
  id: "test/fetched",
  name: "Test Fetched",
  context_length: 128000,
  max_completion_tokens: 8000,
  pricing: { prompt: "0.2", completion: "0.4" },
  supported_features: ["reasoning"],
  input_modalities: ["text"],
};

async function getRefresh(): Promise<Refresh> {
  const registerProvider =
    vi.fn<(id: string, config: ProviderConfig) => void>();
  await register({ registerProvider } as unknown as ExtensionAPI);
  const refresh = registerProvider.mock.calls[0]?.[1].refreshModels;
  if (!refresh) throw new Error("Provider has no refresh callback");
  return refresh;
}

function authenticatedRefresh() {
  vi.stubGlobal("fetch", async () => Response.json({ data: [fetchedModel] }));
  return {
    allowNetwork: true,
    credential: { type: "api_key", key: "test-key" },
    signal: new AbortController().signal,
  };
}

afterEach(() => vi.unstubAllGlobals());

describe("Poolside model refresh", () => {
  it("loads stored models from a host with a store callback", async () => {
    const refresh = await getRefresh();
    const read = vi.fn(async () => cachedEntry);
    const config = {
      allowNetwork: false,
      signal: new AbortController().signal,
      store: { read },
    };

    const models = await refresh(config as unknown as RefreshContext);

    expect(read).toHaveBeenCalledOnce();
    expect(models).toEqual([expect.objectContaining({ id: cachedModel.id })]);
  });

  it("writes fetched models to a host with a store callback", async () => {
    const refresh = await getRefresh();
    const write = vi.fn();
    const config = {
      ...authenticatedRefresh(),
      store: { read: async () => undefined, write },
    };

    const models = await refresh(config as unknown as RefreshContext);

    expect(models).toEqual([expect.objectContaining({ id: fetchedModel.id })]);
    expect(write).toHaveBeenCalledExactlyOnceWith({
      models,
      checkedAt: expect.any(Number),
    });
  });

  it("publishes fetched models to a host with a publish callback", async () => {
    const refresh = await getRefresh();
    const publish = vi.fn(async () => true);
    const config = { ...authenticatedRefresh(), publish };

    const models = await refresh(config as unknown as RefreshContext);

    expect(models).toEqual([expect.objectContaining({ id: fetchedModel.id })]);
    expect(publish).toHaveBeenCalledExactlyOnceWith({
      persist: { models, checkedAt: expect.any(Number) },
    });
  });
});
