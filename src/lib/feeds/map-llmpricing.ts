import type { OfficialModel, RelayQuote, RelayStation } from "@/lib/types";

import { collectedProvenance, familyFromText, isSentinelPrice, num, quoted, shortId, usdPerMillion } from "./common";

export interface LlmPriceSide {
  provider?: string;
  modelId?: string;
  input?: number | null;
  output?: number | null;
  cacheRead?: number | null;
  cacheWrite?: number | null;
}

export interface LlmModel {
  id: string;
  name: string;
  lab?: string;
  official?: LlmPriceSide | null;
  cheapest?: LlmPriceSide | null;
  url?: string;
  lastUpdated?: string;
}

export interface LlmModelsFile {
  meta?: { syncedAt?: string; source?: string; generatedFrom?: string };
  models: LlmModel[];
}

export interface LlmProvider {
  id: string;
  name: string;
  tier?: string;
  doc?: string | null;
  api?: string | null;
}

export interface LlmProvidersFile {
  meta?: { syncedAt?: string; license?: string; attribution?: string };
  providers: LlmProvider[];
}

const TIER_LABEL: Record<string, string> = {
  gateway: "网关渠道",
  cloud: "云推理渠道",
  lab: "实验室/厂商渠道",
};

export function mapLlmPricing(
  modelsFile: LlmModelsFile,
  providersFile: LlmProvidersFile | null,
  collectedAt: string,
): { models: OfficialModel[]; stations: RelayStation[]; quotes: RelayQuote[] } {
  const providers = new Map((providersFile?.providers ?? []).map((item) => [item.id, item]));
  const syncedAt = modelsFile.meta?.syncedAt ?? collectedAt;
  const models: OfficialModel[] = [];
  const stations = new Map<string, RelayStation>();
  const quotes: RelayQuote[] = [];

  for (const model of modelsFile.models ?? []) {
    const official = cashSide(model.official);
    if (official) {
      const provider = providers.get(official.provider ?? "");
      models.push({
        id: shortId("llpoff", model.id),
        vendor: provider?.name || official.provider || model.lab || "unknown",
        family: familyFromText(`${model.id} ${model.lab ?? ""} ${model.name}`),
        model: model.name,
        inputPerMTok: usdPerMillion(official.input),
        outputPerMTok: usdPerMillion(official.output),
        cacheReadPerMTok: usdPerMillion(official.cacheRead),
        cacheWritePerMTok: usdPerMillion(official.cacheWrite),
        cacheDisclosed: official.cacheRead != null || official.cacheWrite != null,
        updatedAt: syncedAt,
        freshness: "unknown",
        sourceUrl: model.url || `https://llmpricing.dev/m/${model.id}/`,
        notes: "llmpricing.dev 标注的厂商自营 API 现金价（USD/1M）。本站没有逐条打开厂商定价页复核。最低渠道价不在这一行。",
        priceLayer: "official_cash",
        host: official.provider ?? null,
        sample: false,
        provenance: collectedProvenance({
          sourceSite: "llmpricing.dev",
          sourceUrl: model.url || "https://llmpricing.dev/api/models.json",
          observedAt: syncedAt,
          collectedAt,
          confidence: "medium",
          note: "CC BY 4.0。官方价与最低渠道价分开存放。",
        }),
      });
    }

    const cheapest = cashSide(model.cheapest);
    if (!cheapest?.provider) continue;
    const provider = providers.get(cheapest.provider);
    const stationId = shortId("llp", cheapest.provider);
    if (!stations.has(stationId)) {
      stations.set(stationId, {
        id: stationId,
        name: provider?.name || cheapest.provider,
        software: TIER_LABEL[provider?.tier ?? ""] ?? "最低付费渠道",
        url: provider?.doc || null,
        minTopupCny: null,
        refundPolicy: null,
        balanceExpiry: null,
        sample: false,
        provenance: collectedProvenance({
          sourceSite: "llmpricing.dev",
          sourceUrl: "https://llmpricing.dev/api/providers.json",
          observedAt: syncedAt,
          collectedAt,
          note: provider?.tier === "gateway" ? "网关渠道的最低标价，不是国内中转倍率。" : "最低付费渠道的 USD/1M 标价，不是综合倍率。",
        }),
      });
    }
    quotes.push({
      id: shortId("llpq", model.id, cheapest.provider),
      relayId: stationId,
      stationName: provider?.name || cheapest.provider,
      groupName: "最低付费渠道 · USD/1M",
      modelFamily: familyFromText(`${model.id} ${model.name}`),
      modelName: model.name,
      topupRatio: null,
      modelRatio: null,
      blendedRatio: null,
      ratioBasis: "official_usd",
      cacheReadRatio: null,
      cacheWriteRatio: null,
      cacheDisclosed: cheapest.cacheRead != null || cheapest.cacheWrite != null,
      upstream: provider?.tier === "cloud" ? "cloud" : "undisclosed",
      availability7d: null,
      sampleSize7d: null,
      updatedAt: syncedAt,
      checkedAt: syncedAt,
      freshness: "unknown",
      disclosureScore: 0,
      missingFields: [],
      tier: "unmonitored",
      quoteKind: "channel_usd_per_mtok",
      inputQuote: quoted(cheapest.input, "usd_per_mtok"),
      outputQuote: quoted(cheapest.output, "usd_per_mtok"),
      cacheReadQuote: quoted(cheapest.cacheRead, "usd_per_mtok"),
      cacheWriteQuote: quoted(cheapest.cacheWrite, "usd_per_mtok"),
      sample: false,
      provenance: collectedProvenance({
        sourceSite: "llmpricing.dev",
        sourceUrl: model.url || "https://llmpricing.dev/api/models.json",
        observedAt: syncedAt,
        collectedAt,
        confidence: "medium",
        note: "最低付费渠道的每百万 token 美元标价。不是官方现金价，也不是充值倍率 × 模型倍率。",
      }),
    });
  }

  return { models, stations: [...stations.values()], quotes };
}

function cashSide(side: LlmPriceSide | null | undefined): (LlmPriceSide & { input: number | null; output: number | null; cacheRead: number | null; cacheWrite: number | null }) | null {
  if (!side) return null;
  const input = num(side.input);
  const output = num(side.output);
  const cacheRead = num(side.cacheRead);
  const cacheWrite = num(side.cacheWrite);
  if (isSentinelPrice(input) || isSentinelPrice(output) || isSentinelPrice(cacheRead) || isSentinelPrice(cacheWrite)) return null;
  if (input == null && output == null) return null;
  if ((input != null && input < 0) || (output != null && output < 0)) return null;
  return { ...side, input, output, cacheRead, cacheWrite };
}
