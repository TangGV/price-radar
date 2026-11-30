import fs from "node:fs";
import path from "node:path";

import { freshnessPolicy } from "./catalog";
import { fixtureCatalog, type PriceCatalog } from "./price-catalog";
import { ApiError } from "./http";
import { UPSTREAM_LABEL, WARRANTY_LABEL } from "./labels";
import {
  RELIABLE_FILTER,
  TIER_RANK,
  includesText,
  paginate,
  pickLowest,
  pickOfficialQuote,
  toQuoteRef,
  warrantyIsWeak,
} from "./pricing";
import {
  SCHEMA_VERSION,
  type ChannelGroup,
  type ChannelGroupSummary,
  type ChannelListing,
  type ChannelQuery,
  type CodingPlan,
  type Comparable,
  type CompareBoard,
  type DeliveryType,
  type ListingQuery,
  type ListingReport,
  type MetaPayload,
  type ModelFamily,
  type ModelQuery,
  type OfficialModel,
  type OfficialPlanQuery,
  type OfficialPlanSummary,
  type OfficialQuote,
  type Page,
  type PriceDataSource,
  type ProductFamily,
  type ForumPriceSignal,
  type Provenance,
  type RelayQuote,
  type RelayQuoteQuery,
  type RelayStation,
  type RelayStationSummary,
  type ReportInput,
  type SearchHit,
  type SignalQuery,
  type SourceHealth,
} from "./types";

let reportChain: Promise<void> = Promise.resolve();

function byTime(a: string | null, b: string | null): number {
  return Date.parse(b ?? "0") - Date.parse(a ?? "0");
}

function matchListing(
  item: ChannelListing,
  query: { q?: string; platform?: ProductFamily[]; delivery?: DeliveryType[]; compareKey?: string; groupId?: string },
): boolean {
  if (query.groupId && item.groupId !== query.groupId) return false;
  if (query.compareKey && item.compareKey !== query.compareKey) return false;
  if (query.platform?.length && !query.platform.includes(item.platform)) return false;
  if (query.delivery?.length && !query.delivery.includes(item.deliveryType)) return false;
  return includesText(`${item.groupName} ${item.shopName} ${item.productTitle} ${item.platformName} ${item.warrantyKeywords.join(" ")}`, query.q ?? "");
}

export function summarizeGroup(group: ChannelGroup, related: ChannelListing[], query: ChannelQuery): ChannelGroupSummary {
  const filter = { shopKinds: query.shopKinds, includeOos: query.includeOos, includeStale: query.includeStale };
  const lowestPick = pickLowest(related, filter);
  const warrantyPick = pickLowest(related, { ...filter, warranty: "substantive" });
  const withSelf = pickLowest(related, { ...filter, shopKinds: ["platform", "self_hosted"] });
  const visible = related.filter((item) => query.shopKinds.includes(item.shopKind));
  const selfWinner = withSelf.winner;
  const selfHidden =
    !query.shopKinds.includes("self_hosted") &&
    selfWinner?.shopKind === "self_hosted" &&
    (lowestPick.winner == null || (selfWinner.priceCny ?? Infinity) < (lowestPick.winner.priceCny ?? Infinity));
  const live = related.find((item) => item.sample === false);
  return {
    ...group,
    sample: related.length === 0 || related.some((item) => item.sample !== false),
    provenance: live?.provenance ?? related[0]?.provenance,
    listingCount: visible.length,
    inStockCount: visible.filter((item) => item.stock === "in_stock").length,
    outOfStockCount: visible.filter((item) => item.stock === "out_of_stock").length,
    lowest: lowestPick.winner ? toQuoteRef(lowestPick.winner) : null,
    warrantyLowest: warrantyPick.winner ? toQuoteRef(warrantyPick.winner) : null,
    cheaperExcluded: lowestPick.excluded.slice(0, 3),
    selfHostedCheaperHidden: selfHidden,
    lowestWarrantyWeak: lowestPick.winner ? warrantyIsWeak(lowestPick.winner.warrantyScope) : false,
  };
}

function displayedSample(catalog: PriceCatalog): boolean {
  const modules = catalog.modules;
  return modules.channels.sample || modules.officialPrices.sample || modules.officialApi.sample || modules.relays.sample || catalog.fx().sample;
}

export class MockPriceDataSource implements PriceDataSource {
  constructor(protected readonly catalog: PriceCatalog = fixtureCatalog) {}

  async health(): Promise<SourceHealth> {
    const now = new Date();
    const times = this.catalog.listings(now).map((item) => item.updatedAt).filter((item): item is string => Boolean(item)).sort();
    return {
      ok: true,
      id: this.catalog.id,
      name: this.catalog.sourceName,
      lastSyncedAt: this.catalog.generatedAt ?? times.at(-1) ?? now.toISOString(),
      sample: displayedSample(this.catalog),
      mode: this.catalog.mode,
    };
  }

  async getFx() {
    return this.catalog.fx();
  }

  async getMeta(): Promise<MetaPayload> {
    const now = new Date();
    return {
      schemaVersion: SCHEMA_VERSION,
      sample: displayedSample(this.catalog),
      source: await this.health(),
      policy: freshnessPolicy(),
      fx: this.catalog.fx(),
      counts: {
        channelGroups: this.catalog.groups().length,
        channelListings: this.catalog.listings(now).length,
        officialPlans: this.catalog.plans().length,
        officialModels: this.catalog.models(now).length,
        codingPlans: this.catalog.codingPlans(now).length,
        relays: this.catalog.stations().length,
        relayQuotes: this.catalog.relayQuotes(now).length,
      },
      compareProducts: this.catalog.compareProducts,
      defaults: { channels: { shopKinds: ["platform"], includeOos: false, includeStale: false } },
      disclaimer: this.catalog.note,
      modules: this.catalog.modules,
    };
  }

  async listChannelGroups(query: ChannelQuery) {
    const now = new Date();
    const all = this.catalog.listings(now).filter((item) => matchListing(item, query));
    const groups = this.catalog.groups().filter((group) => {
      if (query.compareKey && group.compareKey !== query.compareKey) return false;
      if (query.groupId && group.id !== query.groupId) return false;
      if (query.platform?.length && !query.platform.includes(group.platform)) return false;
      const related = all.filter((item) => item.groupId === group.id);
      if (query.delivery?.length && related.length === 0) return false;
      if (query.q && related.length === 0 && !includesText(`${group.name} ${group.subtitle} ${group.tags.join(" ")}`, query.q)) return false;
      return true;
    });
    const summaries = groups.map((group) => summarizeGroup(group, all.filter((item) => item.groupId === group.id), query));
    summaries.sort((a, b) => {
      if (query.sort === "name") return a.name.localeCompare(b.name, "zh-CN");
      if (query.sort === "updated") return byTime(a.lowest?.updatedAt ?? null, b.lowest?.updatedAt ?? null);
      if (query.sort === "warranty") {
        return (a.warrantyLowest?.priceCny ?? Number.POSITIVE_INFINITY) - (b.warrantyLowest?.priceCny ?? Number.POSITIVE_INFINITY);
      }
      return (a.lowest?.priceCny ?? Number.POSITIVE_INFINITY) - (b.lowest?.priceCny ?? Number.POSITIVE_INFINITY);
    });
    return paginate(summaries, query.page, query.pageSize);
  }

  async listChannelListings(query: ListingQuery): Promise<Page<ChannelListing>> {
    let items = this.catalog.listings(new Date()).filter((item) => matchListing(item, query) && query.shopKinds.includes(item.shopKind));
    if (!query.includeOos) items = items.filter((item) => item.stock === "in_stock");
    if (!query.includeStale) items = items.filter((item) => item.freshness === "fresh" || item.freshness === "aging");
    items.sort((a, b) => {
      if (query.sort === "name") return a.productTitle.localeCompare(b.productTitle, "zh-CN");
      if (query.sort === "updated") return byTime(a.updatedAt, b.updatedAt);
      return (a.priceCny ?? Number.POSITIVE_INFINITY) - (b.priceCny ?? Number.POSITIVE_INFINITY);
    });
    return paginate(items, query.page, query.pageSize);
  }

  async listOfficialPlans(query: OfficialPlanQuery): Promise<Page<OfficialPlanSummary>> {
    const now = new Date();
    const fx = this.catalog.fx().rate;
    const quotes = this.catalog.quotes(now);
    const plans = this.catalog.plans().filter((plan) => {
      if (query.product?.length && !query.product.includes(plan.product)) return false;
      return includesText(`${plan.name} ${plan.vendor}`, query.q ?? "");
    });
    const summaries: OfficialPlanSummary[] = plans.map((plan) => {
      const related = quotes.filter((quote) => quote.planId === plan.id);
      const picked = pickOfficialQuote(related, query.includeStale);
      const usBaselineCny = plan.usBaselineUsd * fx;
      const cny = picked.winner?.usdAmount != null ? picked.winner.usdAmount * fx : null;
      return {
        ...plan,
        quoteCount: related.length,
        usBaselineCny,
        lowest:
          picked.winner && cny != null && picked.winner.usdAmount != null
            ? {
                quoteId: picked.winner.id,
                regionName: picked.winner.regionName,
                channel: picked.winner.channel,
                usdAmount: picked.winner.usdAmount,
                cnyAmount: cny,
                updatedAt: picked.winner.updatedAt,
                freshness: picked.winner.freshness,
                barriers: picked.winner.barriers,
                savingsVsUs: usBaselineCny > 0 ? (usBaselineCny - cny) / usBaselineCny : null,
              }
            : null,
        cheaperExcluded: picked.excluded,
      };
    });
    summaries.sort((a, b) =>
      query.sort === "name"
        ? a.name.localeCompare(b.name, "zh-CN")
        : (a.lowest?.cnyAmount ?? Number.POSITIVE_INFINITY) - (b.lowest?.cnyAmount ?? Number.POSITIVE_INFINITY),
    );
    return paginate(summaries, query.page, query.pageSize);
  }

  async listOfficialQuotes(planId: string): Promise<OfficialQuote[]> {
    if (!this.catalog.plans().some((plan) => plan.id === planId)) throw new ApiError(404, "NOT_FOUND", "没有这个官方套餐");
    return this.catalog.quotes(new Date())
      .filter((quote) => quote.planId === planId)
      .sort((a, b) => (a.usdAmount ?? Number.POSITIVE_INFINITY) - (b.usdAmount ?? Number.POSITIVE_INFINITY));
  }

  async listOfficialModels(query: ModelQuery): Promise<Page<OfficialModel>> {
    const items = this.catalog.models(new Date()).filter((model) => {
      if (query.family?.length && !query.family.includes(model.family)) return false;
      return includesText(`${model.model} ${model.vendor}`, query.q ?? "");
    });
    return paginate(items, query.page, query.pageSize);
  }

  async listCodingPlans(query: ModelQuery): Promise<Page<CodingPlan>> {
    const items = this.catalog.codingPlans(new Date()).filter((plan) => includesText(`${plan.name} ${plan.vendor} ${plan.models.join(" ")}`, query.q ?? ""));
    return paginate(items, query.page, query.pageSize);
  }

  async listRelayQuotes(query: RelayQuoteQuery): Promise<Page<RelayQuote>> {
    let items = this.catalog.relayQuotes(new Date()).filter((quote) => matchQuote(quote, query));
    if (!query.includeStale) items = items.filter((quote) => quote.freshness === "fresh" || quote.freshness === "aging");
    items.sort((a, b) => sortQuote(a, b, query.sort));
    return paginate(items, query.page, query.pageSize);
  }

  async listRelayStations(query: RelayQuoteQuery): Promise<Page<RelayStationSummary>> {
    const quotes = this.catalog.relayQuotes(new Date()).filter((quote) => matchQuote(quote, query));
    const rows = this.catalog.stations()
      .filter((station) => {
        if (query.relayId && station.id !== query.relayId) return false;
        const related = quotes.filter((quote) => quote.relayId === station.id);
        if (query.family?.length || query.upstream?.length) return related.length > 0;
        return query.q ? related.length > 0 || includesText(station.name, query.q) : true;
      })
      .map((station) => stationSummary(station, quotes.filter((quote) => quote.relayId === station.id), query.includeStale));
    rows.sort((a, b) => TIER_RANK[a.bestTier] - TIER_RANK[b.bestTier] || a.name.localeCompare(b.name, "zh-CN"));
    return paginate(rows, query.page, query.pageSize);
  }

  async compare(product: string, research: boolean): Promise<CompareBoard> {
    const meta = this.catalog.compareProducts.find((item) => item.key === product);
    if (!meta) throw new ApiError(404, "NOT_FOUND", "没有这个对照商品");
    const now = new Date();
    const fx = this.catalog.fx();
    const plan = this.catalog.plans().find((item) => item.compareKey === product);
    const officialPick = pickOfficialQuote(plan ? this.catalog.quotes(now).filter((quote) => quote.planId === plan.id) : [], research);
    const pool = this.catalog.listings(now).filter((item) => item.compareKey === product);
    const flags = { includeOos: research, includeStale: research };
    const reliablePick = pickLowest(pool, { ...flags, ...RELIABLE_FILTER });
    const anyPick = pickLowest(pool, { ...flags, shopKinds: ["platform", "self_hosted"] });
    const officialCny = officialPick.winner?.usdAmount != null ? officialPick.winner.usdAmount * fx.rate : null;
    const usCny = plan ? plan.usBaselineUsd * fx.rate : null;
    const officialSample = this.catalog.modules.officialPrices.sample || fx.sample;
    const channelSample = this.catalog.modules.channels.sample;
    const pack = <T,>(title: string, definition: string, item: T | null, cny: number | null, sample: boolean, provenance?: Provenance) => ({
      title,
      definition,
      item,
      priceCny: cny,
      priceUsd: cny == null ? null : cny / fx.rate,
      sample,
      provenance,
    });
    return {
      product,
      label: meta.label,
      vendor: meta.vendor,
      research,
      fx,
      official: pack(
        "官方最低可买地区价",
        "只取资格匹配、有美元金额、未过期的官网 / App Store / Google Play 标价。促销和过期低价不获胜。",
        officialPick.winner && plan
          ? {
              planId: plan.id,
              quoteId: officialPick.winner.id,
              regionName: officialPick.winner.regionName,
              channel: officialPick.winner.channel,
              barriers: officialPick.winner.barriers,
              freshness: officialPick.winner.freshness,
              updatedAt: officialPick.winner.updatedAt,
              usBaselineUsd: plan.usBaselineUsd,
              savingsVsUs: officialCny != null && usCny ? (usCny - officialCny) / usCny : null,
            }
          : null,
        officialCny,
        officialSample,
        officialPick.winner?.provenance ?? plan?.provenance,
      ),
      reliable: pack(
        "最便宜的可靠渠道",
        "平台卡网、有货、未过期、代充或 CDK，并且质保写明掉订阅或封号。成品号、自建站、只保首登和未披露质保不进这一列。",
        reliablePick.winner ? listingColumn(reliablePick.winner) : null,
        reliablePick.winner?.priceCny ?? null,
        channelSample,
        reliablePick.winner?.provenance,
      ),
      anyChannel: pack(
        "最便宜的任意渠道",
        "有货且未过期即可，包含成品号、自建站和只保首登。它只说明标价可以多低，不说明能不能安心用。",
        anyPick.winner ? listingColumn(anyPick.winner) : null,
        anyPick.winner?.priceCny ?? null,
        channelSample,
        anyPick.winner?.provenance,
      ),
      excludedCheaper: anyPick.excluded.slice(0, 4).map((item) => ({
        ...item,
        productTitle: pool.find((row) => row.id === item.listingId)?.productTitle ?? item.listingId,
      })),
      sample: officialSample || channelSample,
    };
  }

  async getItems(ids: string[]): Promise<Comparable[]> {
    const now = new Date();
    const fx = this.catalog.fx();
    const items: Comparable[] = [];
    for (const id of ids.slice(0, 3)) {
      const found = toComparable(this.catalog, id, now, fx.rate);
      if (found) items.push(found);
    }
    return items;
  }

  async search(q: string): Promise<SearchHit[]> {
    const query = q.trim();
    if (!query) return [];
    const now = new Date();
    const hits: SearchHit[] = [];
    for (const group of this.catalog.groups()) {
      if (includesText(`${group.name} ${group.subtitle} ${group.tags.join(" ")}`, query)) {
        hits.push({ id: `channel-group:${group.id}`, type: "channel-group", module: "卡网订阅", title: group.name, subtitle: group.subtitle, href: `/channels/${group.id}` });
      }
    }
    for (const plan of this.catalog.plans()) {
      if (includesText(`${plan.name} ${plan.vendor}`, query)) {
        hits.push({ id: `official-plan:${plan.id}`, type: "official-plan", module: "官方订阅", title: plan.name, subtitle: plan.vendor, href: `/official-prices/${plan.id}` });
      }
    }
    for (const model of this.catalog.models(now)) {
      if (includesText(`${model.model} ${model.vendor}`, query)) {
        hits.push({ id: `official-model:${model.id}`, type: "official-model", module: "官方 API", title: model.model, subtitle: model.vendor, href: `/official-api?model=${model.id}` });
      }
    }
    for (const plan of this.catalog.codingPlans(now)) {
      if (includesText(`${plan.name} ${plan.vendor}`, query)) {
        hits.push({ id: `coding-plan:${plan.id}`, type: "coding-plan", module: "订阅额度", title: plan.name, subtitle: "不是 API token", href: `/official-api?tab=plans&plan=${plan.id}` });
      }
    }
    for (const station of this.catalog.stations()) {
      if (includesText(station.name, query)) {
        hits.push({ id: `relay-station:${station.id}`, type: "relay-station", module: "中转 API", title: station.name, subtitle: station.software, href: `/api-transit/${station.id}` });
      }
    }
    for (const quote of this.catalog.relayQuotes(now)) {
      if (includesText(`${quote.stationName} ${quote.modelName} ${quote.groupName}`, query)) {
        hits.push({
          id: `relay-quote:${quote.id}`,
          type: "relay-quote",
          module: "中转分组",
          title: quote.modelName,
          subtitle: `${quote.stationName} · ${quote.groupName}`,
          href: `/api-transit/${quote.relayId}?quote=${quote.id}`,
        });
      }
    }
    for (const signal of this.catalog.signals()) {
      if (includesText(`${signal.title} ${signal.excerpt ?? ""} ${signal.sourceSite} ${signal.author ?? ""}`, query)) {
        hits.push({
          id: `forum-signal:${signal.id}`,
          type: "forum-signal",
          module: "论坛线索",
          title: signal.title,
          subtitle: "非官方价，不参与最低价",
          href: `/signals?q=${encodeURIComponent(signal.title)}`,
          research: true,
        });
      }
    }
    return hits.slice(0, 20);
  }

  async listSignals(query: SignalQuery): Promise<Page<ForumPriceSignal>> {
    const site = query.site?.trim().toLowerCase();
    const items = this.catalog.signals().filter((signal) => {
      if (site && signal.sourceSite.toLowerCase() !== site) return false;
      return includesText(`${signal.title} ${signal.excerpt ?? ""} ${signal.author ?? ""} ${signal.sourceSite}`, query.q ?? "");
    });
    items.sort((a, b) => byTime(a.publishedAt ?? a.collectedAt, b.publishedAt ?? b.collectedAt));
    return paginate(items, query.page, query.pageSize);
  }

  async submitReport(input: ReportInput): Promise<ListingReport> {
    const report: ListingReport = {
      ...input,
      id: `rpt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
      createdAt: new Date().toISOString(),
      status: "received",
    };
    const run = reportChain.then(async () => {
      const dir = path.join(process.cwd(), ".data");
      fs.mkdirSync(dir, { recursive: true });
      const file = path.join(dir, "reports.json");
      const current = fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, "utf8")) as ListingReport[]) : [];
      current.push(report);
      fs.writeFileSync(file, JSON.stringify(current, null, 2));
    });
    reportChain = run.then(() => undefined, () => undefined);
    await run;
    return report;
  }

  async exportSnapshot() {
    const now = new Date();
    return {
      schemaVersion: SCHEMA_VERSION,
      sample: this.catalog.modules.officialApi.sample || this.catalog.modules.relays.sample || this.catalog.fx().sample,
      generatedAt: this.catalog.generatedAt ?? now.toISOString(),
      fx: this.catalog.fx(),
      officialModels: this.catalog.models(now).map((model) => ({
        id: model.id,
        provider: model.vendor,
        model: model.model,
        family: model.family,
        input_per_million: model.inputPerMTok?.amount ?? null,
        output_per_million: model.outputPerMTok?.amount ?? null,
        cache_read_per_million: model.cacheReadPerMTok?.amount ?? null,
        cache_write_per_million: model.cacheWritePerMTok?.amount ?? null,
        currency: model.inputPerMTok?.currency ?? model.outputPerMTok?.currency ?? null,
      })),
      relays: this.catalog.relayQuotes(now).map((quote) => ({
        id: quote.id,
        station: quote.stationName,
        model: quote.modelName,
        family: quote.modelFamily,
        blended_ratio: quote.blendedRatio,
        ratio_basis: quote.ratioBasis,
        upstream: quote.upstream,
        disclosure_score: quote.disclosureScore,
        missing: quote.missingFields,
        availability_7d: quote.availability7d,
        sample_size_7d: quote.sampleSize7d,
      })),
    };
  }
}

function listingColumn(listing: ChannelListing) {
  return {
    listingId: listing.id,
    groupId: listing.groupId,
    shopName: listing.shopName,
    productTitle: listing.productTitle,
    deliveryType: listing.deliveryType,
    warrantyScope: listing.warrantyScope,
    shopKind: listing.shopKind,
    freshness: listing.freshness,
    updatedAt: listing.updatedAt,
  };
}

function matchQuote(quote: RelayQuote, query: RelayQuoteQuery): boolean {
  if (query.relayId && quote.relayId !== query.relayId) return false;
  if (query.family?.length && !query.family.includes(quote.modelFamily)) return false;
  if (query.upstream?.length && !query.upstream.includes(quote.upstream)) return false;
  return includesText(`${quote.stationName} ${quote.groupName} ${quote.modelName}`, query.q ?? "");
}

function sortQuote(a: RelayQuote, b: RelayQuote, sort: RelayQuoteQuery["sort"]): number {
  if (sort === "blended") return (a.blendedRatio ?? Number.POSITIVE_INFINITY) - (b.blendedRatio ?? Number.POSITIVE_INFINITY);
  if (sort === "availability") return (b.availability7d ?? -1) - (a.availability7d ?? -1);
  if (sort === "disclosure") return b.disclosureScore - a.disclosureScore;
  if (sort === "updated") return byTime(a.updatedAt, b.updatedAt);
  return TIER_RANK[a.tier] - TIER_RANK[b.tier] || (a.blendedRatio ?? Number.POSITIVE_INFINITY) - (b.blendedRatio ?? Number.POSITIVE_INFINITY);
}

function stationSummary(station: RelayStation, related: RelayQuote[], includeStale: boolean): RelayStationSummary {
  const families = [...new Set(related.map((quote) => quote.modelFamily))];
  const familyRange: RelayStationSummary["familyRange"] = {};
  for (const family of ["claude", "gpt", "gemini", "grok", "domestic"] as ModelFamily[]) {
    const nums = related
      .filter((quote) => quote.modelFamily === family && quote.blendedRatio != null && (includeStale || quote.freshness === "fresh" || quote.freshness === "aging"))
      .map((quote) => quote.blendedRatio!);
    familyRange[family] = nums.length ? { min: Math.min(...nums), max: Math.max(...nums) } : null;
  }
  const best = related.slice().sort((a, b) => TIER_RANK[a.tier] - TIER_RANK[b.tier])[0];
  return {
    ...station,
    quoteCount: related.length,
    families,
    familyRange,
    bestTier: best?.tier ?? "unmonitored",
    disclosureScore: related.length ? Math.round(related.reduce((sum, quote) => sum + quote.disclosureScore, 0) / related.length) : 0,
    missingFields: [...new Set(related.flatMap((quote) => quote.missingFields))],
    availability7d: best?.availability7d ?? null,
    sampleSize7d: related.reduce((sum, quote) => sum + (quote.sampleSize7d ?? 0), 0) || null,
    updatedAt: best?.updatedAt ?? null,
    freshness: best?.freshness ?? "unknown",
  };
}

function toComparable(catalog: PriceCatalog, id: string, now: Date, fx: number): Comparable | null {
  const index = id.indexOf(":");
  const type = index < 0 ? "" : id.slice(0, index);
  const rawId = index < 0 ? id : id.slice(index + 1);
  if (type === "channel-group") {
    const group = catalog.groups().find((item) => item.id === rawId);
    if (!group) return null;
    const summary = summarizeGroup(group, catalog.listings(now).filter((item) => item.groupId === group.id), {
      shopKinds: ["platform"],
      includeOos: false,
      includeStale: false,
      sort: "price",
      page: 1,
      pageSize: 20,
    });
    return {
      id,
      type,
      title: group.name,
      subtitle: group.subtitle,
      href: `/channels/${group.id}`,
      freshness: summary.lowest?.freshness ?? "unknown",
      updatedAt: summary.lowest?.updatedAt ?? null,
      sample: catalog.modules.channels.sample,
      provenance: catalog.listings(now).find((item) => item.groupId === group.id)?.provenance,
      metrics: [
        { key: "price", label: "有货最低价", kind: "money-cny", amount: summary.lowest?.priceCny ?? null, text: null },
        { key: "warranty", label: "质保最低价", kind: "money-cny", amount: summary.warrantyLowest?.priceCny ?? null, text: null },
        { key: "stock", label: "有货 / 缺货", kind: "text", amount: null, text: `${summary.inStockCount} / ${summary.outOfStockCount}` },
        { key: "scope", label: "最低价质保", kind: "text", amount: null, text: summary.lowest ? WARRANTY_LABEL[summary.lowest.warrantyScope] : "未披露" },
      ],
    };
  }
  if (type === "official-plan") {
    const plan = catalog.plans().find((item) => item.id === rawId);
    if (!plan) return null;
    const picked = pickOfficialQuote(catalog.quotes(now).filter((quote) => quote.planId === plan.id), false);
    return {
      id,
      type,
      title: plan.name,
      subtitle: `${plan.vendor} · 官方订阅`,
      href: `/official-prices/${plan.id}`,
      freshness: picked.winner?.freshness ?? "unknown",
      updatedAt: picked.winner?.updatedAt ?? null,
      sample: plan.sample,
      provenance: plan.provenance,
      metrics: [
        { key: "usd", label: "最低地区价", kind: "money-usd", amount: picked.winner?.usdAmount ?? null, text: null },
        { key: "cny", label: "折合人民币", kind: "money-cny", amount: picked.winner?.usdAmount != null ? picked.winner.usdAmount * fx : null, text: null },
        { key: "region", label: "地区", kind: "text", amount: null, text: picked.winner?.regionName ?? "未披露" },
        { key: "us", label: "美国基准", kind: "money-usd", amount: plan.usBaselineUsd, text: null },
      ],
    };
  }
  if (type === "official-model") {
    const model = catalog.models(now).find((item) => item.id === rawId);
    if (!model) return null;
    return {
      id,
      type,
      title: model.model,
      subtitle: `${model.vendor} · 官方 API，不是网页订阅`,
      href: `/official-api?model=${model.id}`,
      freshness: model.freshness,
      updatedAt: model.updatedAt,
      sample: model.sample,
      provenance: model.provenance,
      metrics: [
        { key: "in", label: "输入 / 百万", kind: model.inputPerMTok?.currency === "CNY" ? "money-cny" : "money-usd", amount: model.inputPerMTok?.amount ?? null, text: model.inputPerMTok ? null : "未披露" },
        { key: "out", label: "输出 / 百万", kind: model.outputPerMTok?.currency === "CNY" ? "money-cny" : "money-usd", amount: model.outputPerMTok?.amount ?? null, text: model.outputPerMTok ? null : "未披露" },
        { key: "read", label: "缓存读取", kind: model.cacheReadPerMTok?.currency === "CNY" ? "money-cny" : "money-usd", amount: model.cacheReadPerMTok?.amount ?? null, text: model.cacheDisclosed ? null : "未披露" },
        { key: "write", label: "缓存写入", kind: model.cacheWritePerMTok?.currency === "CNY" ? "money-cny" : "money-usd", amount: model.cacheWritePerMTok?.amount ?? null, text: model.cacheWritePerMTok ? null : "未披露" },
      ],
    };
  }
  if (type === "coding-plan") {
    const plan = catalog.codingPlans(now).find((item) => item.id === rawId);
    if (!plan) return null;
    return {
      id,
      type,
      title: plan.name,
      subtitle: plan.kind === "web_subscription" ? "网页订阅，不是 API token" : "Coding Plan，不是按量 token",
      href: `/official-api?tab=plans&plan=${plan.id}`,
      freshness: plan.freshness,
      updatedAt: plan.updatedAt,
      sample: plan.sample,
      provenance: plan.provenance,
      metrics: [
        { key: "fee", label: "月费", kind: plan.monthlyFee?.currency === "CNY" ? "money-cny" : "money-usd", amount: plan.monthlyFee?.amount ?? null, text: null },
        { key: "h5", label: "5 小时", kind: "text", amount: null, text: plan.quotas.window5h ?? "未披露" },
        { key: "week", label: "每周", kind: "text", amount: null, text: plan.quotas.week ?? "未披露" },
        { key: "month", label: "每月", kind: "text", amount: null, text: plan.quotas.month ?? "未披露" },
      ],
    };
  }
  if (type === "relay-quote") {
    const quote = catalog.relayQuotes(now).find((item) => item.id === rawId);
    if (!quote) return null;
    return {
      id,
      type,
      title: `${quote.stationName} · ${quote.modelName}`,
      subtitle: quote.groupName,
      href: `/api-transit/${quote.relayId}?quote=${quote.id}`,
      freshness: quote.freshness,
      updatedAt: quote.updatedAt,
      sample: quote.sample,
      provenance: quote.provenance,
      metrics: [
        { key: "blend", label: "综合倍率", kind: "ratio", amount: quote.blendedRatio, text: quote.blendedRatio == null ? "无法计算" : null },
        { key: "topup", label: "充值倍率", kind: "ratio", amount: quote.topupRatio, text: null },
        { key: "model", label: "模型倍率", kind: "ratio", amount: quote.modelRatio, text: null },
        { key: "up", label: "上游", kind: "text", amount: null, text: UPSTREAM_LABEL[quote.upstream] },
        { key: "av", label: "7 日可用率", kind: "pct", amount: quote.availability7d, text: null },
        { key: "n", label: "样本量", kind: "text", amount: quote.sampleSize7d, text: quote.sampleSize7d == null ? "未披露" : String(quote.sampleSize7d) },
      ],
    };
  }
  return null;
}
