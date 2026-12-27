import type { CohereModelConfig } from "./models";

export function mergeCohereModels(
  remoteModels: CohereModelConfig[],
  fallbackModels: CohereModelConfig[],
): CohereModelConfig[] {
  const byId = new Map(remoteModels.map((model) => [model.id, model]));

  for (const fallback of fallbackModels) {
    if (!byId.has(fallback.id)) byId.set(fallback.id, fallback);
  }

  return Array.from(byId.values());
}
