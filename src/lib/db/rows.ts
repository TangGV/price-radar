import type { CollectedDocument } from "@/lib/feeds/build";
import { PHASE2_FEEDS } from "@/lib/feeds/phase2";
import type { ChannelListing, FxQuote, OfficialModel, RelayQuote, RelayStation } from "@/lib/types";

export interface SourceRow {
  id: string;
  name: string;
  site: string | null;
  feedUrl: string | null;
  license: string | null;
  attribution: string;
  note: string | null;
}

export interface ProductRow {
  id: string;
  module: "channels" | "official-api" | "api-transit";
  kind: "card_group" | "api_model" | "relay_station";
  name: string;
  family: string | null;
  compareKey: string | null;
  sample: boolean;
  sourceId: string | null;
  payload: unknown;
}

export interface ListingRow {
  id: string;
  productId: string;
  sourceId: string;
  priceCny: number | null;
  currency: "CNY";
  stock: string;
  observedAt: string | null;
  collectedAt: string;
  sample: boolean;
  payload: ChannelListing;
  fingerprint: string;
}

export interface QuoteRow {
  id: string;
  productId: string | null;
  sourceId: string;
  recordType: "official_model" | "relay_quote";
  quoteKind: string | null;
  priceLayer: string | null;
  unit: string | null;
  inputAmount: number | null;
  outputAmount: number | null;
  currency: string | null;
  observedAt: string | null;
  collectedAt: string;
  sample: boolean;
  payload: OfficialModel | RelayQuote;
  fingerprint: string;
}

export interface FxRow {
  id: string;
  base: "USD";
  quote: "CNY";
  rate: number;
  asOf: string;
  sourceId: string;
  sample: boolean;
  payload: FxQuote;
  collectedAt: string;
  fingerprint: string;
}

const SOURCE_META: Record<string, { name: string; site: string | null; license: string | null }> = {
  priceai: { name: "priceai.cc 公开 feed", site: "priceai.cc", license: null },
  llmpricing: { name: "LLM Pricing", site: "llmpricing.dev", license: "CC BY 4.0" },
  zicq: { name: "智客 ZICQ", site: "zicq.com", license: "CC BY 4.0" },
  grandet: { name: "Grandet 公开查价", site: "grandet.ai", license: null },
};

function attributionFor(id: string, doc: CollectedDocument, fallback: string): string {
  const line = doc.attributions.find((item) => {
    if (id === "priceai") return item.includes("priceai.cc");
    if (id === "llmpricing") return item.includes("llmpricing.dev") || item.includes("LLM Pricing");
    if (id === "zicq") return item.includes("zicq.com") || item.includes("ZICQ");
    if (id === "grandet") return item.includes("grandet.ai") || item.includes("Grandet");
    return false;
  });
  return line ?? fallback;
}

export function priceFingerprint(parts: Array<string | number | boolean | null | undefined>): string {
  return parts.map((part) => (part == null ? "" : String(part))).join("|");
}

export function sourceIdFromSite(site: string | undefined, fallback: string): string {
  const host = (site ?? "").toLowerCase();
  if (host.includes("priceai.cc")) return "priceai";
  if (host.includes("llmpricing.dev")) return "llmpricing";
  if (host.includes("zicq.com")) return "zicq";
  if (host.includes("grandet.ai")) return "grandet";
  return fallback;
}

export function rowsFromCollected(doc: CollectedDocument, fx: FxQuote): {
  sources: SourceRow[];
  products: ProductRow[];
  listings: ListingRow[];
  quotes: QuoteRow[];
  fx: FxRow;
} {
  const collectedAt = doc.generatedAt;
  const sources = new Map<string, SourceRow>();
  for (const source of doc.sources) {
    const meta = SOURCE_META[source.id] ?? { name: source.id, site: null, license: null };
    sources.set(source.id, {
      id: source.id,
      name: meta.name,
      site: meta.site,
      feedUrl: source.url,
      license: meta.license,
      attribution: attributionFor(source.id, doc, source.note || source.url),
      note: source.note ?? null,
    });
  }
  sources.set("fx-sample", {
    id: "fx-sample",
    name: "示例汇率",
    site: null,
    feedUrl: null,
    license: null,
    attribution: fx.source,
    note: "公开 feed 没有外汇。这条汇率是示例，不能用来把额度折成官方现金价。",
  });

  const products: ProductRow[] = [];
  const listings: ListingRow[] = [];
  const quotes: QuoteRow[] = [];

  for (const group of doc.channels.groups) {
    products.push({
      id: group.id,
      module: "channels",
      kind: "card_group",
      name: group.name,
      family: group.platform,
      compareKey: group.compareKey,
      sample: false,
      sourceId: "priceai",
      payload: group,
    });
  }
  for (const listing of doc.channels.listings) {
    const sourceId = sourceIdFromSite(listing.provenance?.sourceSite, "priceai");
    listings.push({
      id: listing.id,
      productId: listing.groupId,
      sourceId,
      priceCny: listing.priceCny,
      currency: "CNY",
      stock: listing.stock,
      observedAt: listing.provenance?.observedAt ?? listing.updatedAt,
      collectedAt: listing.provenance?.collectedAt ?? collectedAt,
      sample: listing.sample,
      payload: listing,
      fingerprint: priceFingerprint(["listing", listing.id, listing.priceCny, listing.stock, listing.provenance?.observedAt ?? listing.updatedAt]),
    });
  }
  for (const model of doc.officialApi.models) {
    const sourceId = sourceIdFromSite(model.provenance?.sourceSite, "llmpricing");
    products.push({
      id: model.id,
      module: "official-api",
      kind: "api_model",
      name: model.model,
      family: model.family,
      compareKey: null,
      sample: model.sample,
      sourceId,
      payload: model,
    });
    const input = model.inputPerMTok?.amount ?? null;
    const output = model.outputPerMTok?.amount ?? null;
    quotes.push({
      id: model.id,
      productId: model.id,
      sourceId,
      recordType: "official_model",
      quoteKind: model.priceLayer ?? "official_cash",
      priceLayer: model.priceLayer ?? null,
      unit: model.inputPerMTok ? `${model.inputPerMTok.currency.toLowerCase()}_per_mtok` : model.outputPerMTok ? `${model.outputPerMTok.currency.toLowerCase()}_per_mtok` : null,
      inputAmount: input,
      outputAmount: output,
      currency: model.inputPerMTok?.currency ?? model.outputPerMTok?.currency ?? null,
      observedAt: model.provenance?.observedAt ?? model.updatedAt,
      collectedAt: model.provenance?.collectedAt ?? collectedAt,
      sample: model.sample,
      payload: model,
      fingerprint: priceFingerprint(["model", model.id, model.priceLayer, input, output, model.cacheReadPerMTok?.amount, model.cacheWritePerMTok?.amount, model.provenance?.observedAt ?? model.updatedAt]),
    });
  }
  for (const station of doc.relays.stations) {
    const sourceId = sourceIdFromSite(station.provenance?.sourceSite, "llmpricing");
    products.push({
      id: station.id,
      module: "api-transit",
      kind: "relay_station",
      name: station.name,
      family: null,
      compareKey: null,
      sample: station.sample,
      sourceId,
      payload: station,
    });
  }
  for (const quote of doc.relays.quotes) {
    const sourceId = sourceIdFromSite(quote.provenance?.sourceSite, "grandet");
    const kind = quote.quoteKind ?? "blended_ratio";
    const unit = quote.inputQuote?.unit ?? (kind === "blended_ratio" ? "blended_ratio" : null);
    quotes.push({
      id: quote.id,
      productId: quote.relayId,
      sourceId,
      recordType: "relay_quote",
      quoteKind: kind,
      priceLayer: null,
      unit,
      inputAmount: kind === "blended_ratio" ? quote.blendedRatio : quote.inputQuote?.amount ?? null,
      outputAmount: quote.outputQuote?.amount ?? null,
      currency: kind === "usd_credit" || kind === "cny_credit" ? null : quote.inputQuote?.unit === "cny_per_mtok" ? "CNY" : kind === "channel_usd_per_mtok" ? "USD" : null,
      observedAt: quote.provenance?.observedAt ?? quote.updatedAt,
      collectedAt: quote.provenance?.collectedAt ?? collectedAt,
      sample: quote.sample,
      payload: quote,
      fingerprint: priceFingerprint(["relay", quote.id, kind, unit, quote.inputQuote?.amount, quote.outputQuote?.amount, quote.blendedRatio, quote.provenance?.observedAt ?? quote.updatedAt]),
    });
  }

  return {
    sources: [...sources.values()],
    products,
    listings,
    quotes,
    fx: {
      id: "usd-cny",
      base: "USD",
      quote: "CNY",
      rate: fx.rate,
      asOf: fx.asOf,
      sourceId: "fx-sample",
      sample: fx.sample,
      payload: fx,
      collectedAt,
      fingerprint: priceFingerprint(["fx", fx.rate, fx.asOf, fx.sample, fx.source]),
    },
  };
}

export function documentFromRows(input: {
  generatedAt: string;
  attributions: string[];
  sources: SourceRow[];
  products: ProductRow[];
  listings: ListingRow[];
  quotes: QuoteRow[];
  warnings?: string[];
}): CollectedDocument {
  const groups = input.products.filter((row) => row.kind === "card_group").map((row) => row.payload as CollectedDocument["channels"]["groups"][number]);
  const stations = input.products.filter((row) => row.kind === "relay_station").map((row) => row.payload as RelayStation);
  const models = input.quotes.filter((row) => row.recordType === "official_model").map((row) => row.payload as OfficialModel);
  const relayQuotes = input.quotes.filter((row) => row.recordType === "relay_quote").map((row) => row.payload as RelayQuote);
  return {
    schemaVersion: "1.1.0",
    generatedAt: input.generatedAt,
    attributions: input.attributions,
    sources: input.sources
      .filter((source) => source.id !== "fx-sample")
      .map((source) => ({ id: source.id, url: source.feedUrl ?? "", note: source.note ?? undefined })),
    warnings: input.warnings ?? [],
    deferred: PHASE2_FEEDS,
    channels: { groups, listings: input.listings.map((row) => row.payload) },
    officialApi: { models },
    relays: { stations, quotes: relayQuotes },
  };
}
