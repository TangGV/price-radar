import type { ChannelGroup, ChannelListing, OfficialModel, RelayQuote, RelayStation } from "@/lib/types";

import { mapGrandetBoard, type GrandetBoardResponse } from "./map-grandet";
import { mapLlmPricing, type LlmModelsFile, type LlmProvidersFile } from "./map-llmpricing";
import { mapPriceAiSnapshot, type PriceAiSnapshot } from "./map-priceai";
import { mapZicqRankings, type ZicqRankings } from "./map-zicq";
import { PHASE2_FEEDS } from "./phase2";

export interface FeedSourceMeta {
  id: string;
  url: string;
  observedAt?: string;
  snapshotId?: string;
  note?: string;
}

export interface CollectedDocument {
  schemaVersion: "1.1.0";
  generatedAt: string;
  attributions: string[];
  sources: FeedSourceMeta[];
  warnings: string[];
  deferred: typeof PHASE2_FEEDS;
  channels: { groups: ChannelGroup[]; listings: ChannelListing[] };
  officialApi: { models: OfficialModel[] };
  relays: { stations: RelayStation[]; quotes: RelayQuote[] };
}

export interface BuildInput {
  generatedAt: string;
  priceai?: { snapshot: PriceAiSnapshot; snapshotUrl?: string } | null;
  llmpricing?: { models: LlmModelsFile; providers: LlmProvidersFile | null } | null;
  zicq?: ZicqRankings | null;
  grandetBoards?: GrandetBoardResponse[];
  warnings?: string[];
}

const ATTRIBUTIONS = [
  "卡网库存：priceai.cc 公开 Price Radar feed（https://data.priceai.cc/latest.json）。这是货源库存价，不是本站品牌，也不是官方订阅月费。",
  "厂商现金价与最低渠道价：LLM Pricing（https://llmpricing.dev），CC BY 4.0。请保留对 LLM Pricing 以及上游 models.dev（MIT）、Artificial Analysis、OpenRouter 的署名。官方现金价和最低渠道价分开存放。",
  "OpenRouter 同步价：智客 ZICQ（https://zicq.com）静态文件 /data/llm-rankings.json，CC BY 4.0，上游 openrouter.ai。不是厂商一手价目。",
  "推理云现金价与额度板：Grandet 公开查价契约（https://grandet.ai/public-data/price-finder.json）。USD_CREDIT / CNY_CREDIT 是站内额度，不能和 USD 现金比谁更便宜。",
];

export function buildCollectedCatalog(input: BuildInput): CollectedDocument {
  const warnings = [...(input.warnings ?? [])];
  const sources: FeedSourceMeta[] = [];
  const groups: ChannelGroup[] = [];
  const listings: ChannelListing[] = [];
  const models: OfficialModel[] = [];
  const stations = new Map<string, RelayStation>();
  const quotes: RelayQuote[] = [];

  if (input.priceai?.snapshot) {
    const mapped = mapPriceAiSnapshot(input.priceai.snapshot, input.generatedAt);
    groups.push(...mapped.groups);
    listings.push(...mapped.listings);
    sources.push({
      id: "priceai",
      url: input.priceai.snapshotUrl || input.priceai.snapshot.snapshot_url || "https://data.priceai.cc/latest.json",
      observedAt: input.priceai.snapshot.generated_at,
      snapshotId: input.priceai.snapshot.snapshot_id,
      note: "只下载 snapshot_id 变化后的不可变快照。不抓 HTML，不请求 /api/。",
    });
  }

  if (input.llmpricing?.models) {
    const mapped = mapLlmPricing(input.llmpricing.models, input.llmpricing.providers, input.generatedAt);
    models.push(...mapped.models);
    for (const station of mapped.stations) stations.set(station.id, station);
    quotes.push(...mapped.quotes);
    sources.push({
      id: "llmpricing",
      url: "https://llmpricing.dev/api/models.json",
      observedAt: input.llmpricing.models.meta?.syncedAt,
      note: "official → 官方 API 现金价；cheapest → 中转页的最低渠道层。",
    });
  }

  if (input.zicq) {
    models.push(...mapZicqRankings(input.zicq, input.generatedAt));
    sources.push({
      id: "zicq",
      url: "https://zicq.com/data/llm-rankings.json",
      observedAt: input.zicq.updatedAt,
      note: "OpenRouter 同步价。已丢弃 -1000000 哨兵。不请求 /api/。",
    });
  }

  for (const board of input.grandetBoards ?? []) {
    const mapped = mapGrandetBoard(board, input.generatedAt);
    models.push(...mapped.models);
    for (const station of mapped.stations) {
      if (!stations.has(station.id)) stations.set(station.id, station);
    }
    quotes.push(...mapped.quotes);
  }
  if ((input.grandetBoards ?? []).length > 0) {
    sources.push({
      id: "grandet",
      url: "https://grandet.ai/public-data/price-finder.json",
      observedAt: input.grandetBoards?.find((board) => board.evaluatedAt)?.evaluatedAt,
      note: "模型目录加 compact 查价。官方/推理现金进官方 API，额度板进中转。不抓中转站域名。",
    });
  }

  assertSeparated(models, quotes, warnings);
  return dedupeCollectedDocument({
    schemaVersion: "1.1.0",
    generatedAt: input.generatedAt,
    attributions: ATTRIBUTIONS,
    sources,
    warnings,
    deferred: PHASE2_FEEDS,
    channels: { groups, listings },
    officialApi: { models },
    relays: { stations: [...stations.values()], quotes },
  });
}

export function dedupeCollectedDocument(doc: CollectedDocument): CollectedDocument {
  return {
    ...doc,
    channels: { groups: uniqueIds(doc.channels.groups), listings: uniqueIds(doc.channels.listings) },
    officialApi: { models: uniqueIds(doc.officialApi.models) },
    relays: { stations: uniqueIds(doc.relays.stations), quotes: uniqueIds(doc.relays.quotes) },
  };
}

function uniqueIds<T extends { id: string }>(rows: T[]): T[] {
  const seen = new Map<string, number>();
  return rows.map((row) => {
    const count = seen.get(row.id) ?? 0;
    seen.set(row.id, count + 1);
    if (count === 0) return row;
    return { ...row, id: `${row.id.slice(0, 74)}-${count}` };
  });
}

function assertSeparated(models: OfficialModel[], quotes: RelayQuote[], warnings: string[]) {
  for (const model of models) {
    if (model.priceLayer === "openrouter_sync") continue;
    const blob = `${model.notes} ${model.provenance?.note ?? ""}`;
    if (blob.includes("USD_CREDIT") || blob.includes("CNY_CREDIT")) {
      warnings.push(`官方 API 行 ${model.id} 的说明里出现了额度单位，写入时已保留原行，读取端会再拦一次。`);
    }
  }
  for (const quote of quotes) {
    const kind = quote.quoteKind ?? "blended_ratio";
    if (kind !== "blended_ratio" && quote.blendedRatio != null) {
      warnings.push(`额度/渠道行 ${quote.id} 带了综合倍率，构建结果已清空。`);
      quote.blendedRatio = null;
      quote.topupRatio = null;
      quote.modelRatio = null;
    }
  }
}
