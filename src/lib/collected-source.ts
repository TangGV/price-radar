import fs from "node:fs";
import path from "node:path";

import { CatalogPriceDataSource, refreshCollectedRows, type PriceCatalog } from "./catalog-source";
import { fixtures } from "./catalog";
import type { CollectedDocument } from "./feeds/build";
import { ApiError } from "./http";
import type { ChannelListing, OfficialModel, RelayQuote } from "./types";

let cache: { file: string; mtimeMs: number; document: CollectedDocument } | null = null;

export function collectedPath(): string {
  const override = process.env.PRICE_COLLECTED_PATH ?? process.env.PRICE_DATA_IMPORT_PATH;
  if (override) return path.resolve(/*turbopackIgnore: true*/ override);
  return path.join(process.cwd(), "data", "collected", "latest.json");
}

export function resetCollectedCatalogCache(): void {
  cache = null;
}

export function readCollectedDocument(file = collectedPath()): CollectedDocument {
  if (!fs.existsSync(/*turbopackIgnore: true*/ file)) {
    throw new ApiError(500, "CONFIG", `没有找到采集目录 ${file}。先运行 npm run collect，或改 PRICE_COLLECTED_PATH。不会用示例夹具冒充这份目录。`);
  }
  const stat = fs.statSync(/*turbopackIgnore: true*/ file);
  if (cache && cache.file === file && cache.mtimeMs === stat.mtimeMs) return cache.document;
  const document = JSON.parse(fs.readFileSync(/*turbopackIgnore: true*/ file, "utf8")) as CollectedDocument;
  if (!document || document.schemaVersion !== "1.1.0" || !document.channels || !document.officialApi || !document.relays) {
    throw new ApiError(500, "CONFIG", "采集目录不是 schema 1.1.0，已拒绝加载。");
  }
  cache = { file, mtimeMs: stat.mtimeMs, document };
  return document;
}

export function documentToCatalog(document: CollectedDocument, now: Date): PriceCatalog {
  const fixture = fixtures();
  const generatedAt = document.generatedAt || now.toISOString();
  const listings = (document.channels.listings ?? []).filter(keepListing);
  const groups = (document.channels.groups ?? []).filter((group) => listings.some((item) => item.groupId === group.id));
  const models = (document.officialApi.models ?? []).filter(keepModel);
  const quotes = (document.relays.quotes ?? []).filter(keepQuote);
  const stationIds = new Set(quotes.map((quote) => quote.relayId));
  const stations = (document.relays.stations ?? []).filter((station) => stationIds.has(station.id) && station.sample === false);
  const base: PriceCatalog = {
    sourceId: "public",
    sourceName: "公开 JSON feed",
    mode: "collected-file",
    generatedAt,
    disclaimer:
      "比价雷达不卖货、不收款、不代充。卡网价来自 priceai.cc 公开 feed；token 现金价来自 llmpricing、Grandet 和 ZICQ 的公开 JSON，同一模型意见不一致时保留多行。最低渠道价和额度价在中转页，不能当成官方现金价。官方地区订阅月费没有合格来源，所以这一模块是空的。汇率仍是示例。付款前请回源确认。",
    attributions: document.attributions ?? [],
    compareProducts: fixture.compareProducts,
    fx: fixture.fx,
    groups,
    listings,
    plans: [],
    officialQuotes: [],
    models,
    codingPlans: [],
    stations,
    relayQuotes: quotes,
    modules: {
      channels: listings.length
        ? { mode: "collected", sample: false, note: "priceai.cc 卡网库存，不是官方月费。" }
        : { mode: "empty", sample: true, note: "这次目录里没有卡网行。" },
      officialPrices: {
        mode: "empty",
        sample: true,
        note: "没有合格的官方地区订阅标价。不使用卡网代充价，也不回退到示例夹具。",
      },
      officialApi: models.length
        ? { mode: "collected", sample: false, note: "现金价按来源分行。OpenRouter 同步价不是厂商一手价目。" }
        : { mode: "empty", sample: true, note: "这次目录里没有 token 现金价。" },
      codingPlans: { mode: "empty", sample: true, note: "这四条公开 feed 没有 Coding Plan 或网页订阅月费。" },
      relays: quotes.length
        ? { mode: "collected", sample: false, note: "最低渠道是 USD/1M。Grandet 额度保持 USD_CREDIT / CNY_CREDIT，不换算成现金倍率。" }
        : { mode: "empty", sample: true, note: "这次目录里没有渠道或额度行。" },
      fx: { mode: "mock", sample: true, note: "公开 feed 没有外汇，汇率仍是示例夹具。" },
    },
  };
  return refreshCollectedRows(base, now);
}

function keepListing(listing: ChannelListing): boolean {
  if (listing.sample !== false) return false;
  if (listing.priceCny == null || listing.priceCny <= 0) return false;
  try {
    const host = new URL(listing.purchaseUrl).hostname;
    if (host === "example.com" || host.endsWith(".example.com")) return false;
  } catch {
    return false;
  }
  return true;
}

function keepModel(model: OfficialModel): boolean {
  if (model.sample !== false) return false;
  if (!model.priceLayer || model.priceLayer === "sample") return false;
  return true;
}

function keepQuote(quote: RelayQuote): boolean {
  if (quote.sample !== false) return false;
  const kind = quote.quoteKind ?? "blended_ratio";
  if (kind === "blended_ratio") return false;
  return Boolean(quote.inputQuote || quote.outputQuote);
}

export class CollectedPriceDataSource extends CatalogPriceDataSource {
  constructor() {
    super((now) => documentToCatalog(readCollectedDocument(), now));
  }
}
