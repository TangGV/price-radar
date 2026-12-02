import type { OfficialModel } from "@/lib/types";

import { collectedProvenance, familyFromText, isSentinelPrice, num, shortId, usdPerMillion } from "./common";

export interface ZicqItem {
  id?: string;
  slug?: string;
  modelName?: string;
  provider?: string;
  pricePrompt?: number | null;
  priceCompletion?: number | null;
  priceCacheRead?: number | null;
  priceCacheWrite?: number | null;
  isFree?: boolean;
  detailsUrl?: string;
}

export interface ZicqRankings {
  source?: string;
  updatedAt?: string;
  items?: ZicqItem[];
}

const JSON_URL = "https://zicq.com/data/llm-rankings.json";
const PAGE_URL = "https://zicq.com/zh/rankings/models?dim=price";

export function mapZicqRankings(file: ZicqRankings, collectedAt: string): OfficialModel[] {
  const observedAt = file.updatedAt ?? collectedAt;
  const models: OfficialModel[] = [];
  for (const item of file.items ?? []) {
    const prompt = num(item.pricePrompt);
    const completion = num(item.priceCompletion);
    const cacheRead = num(item.priceCacheRead);
    const cacheWrite = num(item.priceCacheWrite);
    if ([prompt, completion, cacheRead, cacheWrite].some(isSentinelPrice)) continue;
    if (prompt == null && completion == null) continue;
    if ((prompt != null && prompt < 0) || (completion != null && completion < 0)) continue;
    const name = item.modelName?.trim();
    if (!name) continue;
    const key = item.slug || item.id || name;
    models.push({
      id: shortId("zicq", key, name),
      vendor: (item.provider || "OpenRouter").replace(/^~/, ""),
      family: familyFromText(`${item.provider ?? ""} ${name}`),
      model: name,
      inputPerMTok: usdPerMillion(prompt),
      outputPerMTok: usdPerMillion(completion),
      cacheReadPerMTok: usdPerMillion(cacheRead),
      cacheWritePerMTok: usdPerMillion(cacheWrite),
      cacheDisclosed: cacheRead != null || cacheWrite != null,
      updatedAt: observedAt,
      freshness: "unknown",
      sourceUrl: PAGE_URL,
      notes: "OpenRouter 同步价（ZICQ 静态 JSON，约每小时更新），不是厂商一手官方价目。单位按来源页的 USD/1M。没有请求 ZICQ 的 /api/。",
      priceLayer: "openrouter_sync",
      host: "openrouter.ai",
      sample: false,
      provenance: collectedProvenance({
        sourceSite: "zicq.com",
        sourceUrl: JSON_URL,
        observedAt,
        collectedAt,
        confidence: "medium",
        note: `CC BY 4.0。上游 ${file.source || "openrouter.ai/api/v1/models"}。与 llmpricing / Grandet 的官方现金价分开保留。`,
      }),
    });
  }
  return models;
}
