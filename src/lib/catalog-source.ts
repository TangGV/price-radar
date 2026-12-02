import fs from "node:fs";
import path from "node:path";

import {
  channelListings,
  codingPlanRows,
  fixtures,
  freshnessPolicy,
  officialModels,
  regionQuotes,
  relayQuoteRows,
  stationRows,
} from "./catalog";
import { ApiError } from "./http";
import { UPSTREAM_LABEL, WARRANTY_LABEL } from "./labels";
import {
  TIER_RANK,
  blendedRatio,
  disclosureOf,
  freshnessOf,
  includesText,
  paginate,
  pickLowest,
  pickOfficialQuote,
  qualityTier,
  toQuoteRef,
  warrantyIsWeak,
} from "./pricing";
import {
  SCHEMA_VERSION,
  type CatalogIndex,
  type ChannelGroup,
  type ChannelGroupSummary,
  type ChannelListing,
  type ChannelQuery,
  type CodingPlan,
  type Comparable,
  type CompareBoard,
  type DeliveryType,
  type FxQuote,
  type ListingQuery,
  type ListingReport,
  type MetaPayload,
  type ModelFamily,
  type ModelQuery,
  type OfficialModel,
  type OfficialPlan,
  type OfficialPlanQuery,
  type OfficialPlanSummary,
  type OfficialQuote,
  type Page,
  type PriceDataSource,
  type PriceModule,
  type ProductFamily,
  type RelayQuote,
  type RelayQuoteQuery,
  type RelayStation,
  type RelayStationSummary,
  type ReportInput,
  type SearchHit,
  type SourceHealth,
} from "./types";

export interface PriceCatalog {
  sourceId: string;
  sourceName: string;
  mode: SourceHealth["mode"];
  generatedAt: string;
  disclaimer: string;
  attributions: string[];
  compareProducts: Array<{ key: string; label: string; vendor: string }>;
  fx: FxQuote;
  groups: ChannelGroup[];
  listings: ChannelListing[];
  plans: OfficialPlan[];
  officialQuotes: OfficialQuote[];
  models: OfficialModel[];
  codingPlans: CodingPlan[];
  stations: RelayStation[];
  relayQuotes: RelayQuote[];
  modules: MetaPayload["modules"];
}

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
  return {
    ...group,
    listingCount: visible.length,
    inStockCount: visible.filter((item) => item.stock === "in_stock").length,
    outOfStockCount: visible.filter((item) => item.stock === "out_of_stock").length,
    lowest: lowestPick.winner ? toQuoteRef(lowestPick.winner) : null,
    warrantyLowest: warrantyPick.winner ? toQuoteRef(warrantyPick.winner) : null,
    cheaperExcluded: lowestPick.excluded.slice(0, 3),
    selfHostedCheaperHidden: selfHidden,
    lowestWarrantyWeak: lowestPick.winner ? warrantyIsWeak(lowestPick.winner.warrantyScope) : false,
    sample: related.length === 0 || related.some((item) => item.sample),
    provenance: related.find((item) => !item.sample)?.provenance ?? related[0]?.provenance,
  };
}

export function fixtureCatalog(now: Date): PriceCatalog {
  const data = fixtures();
  const moduleStatus = { mode: "mock" as const, sample: true };
  return {
    sourceId: "mock",
    sourceName: data.sourceName,
    mode: "fixture-clock",
    generatedAt: now.toISOString(),
    disclaimer: data.note,
    attributions: [],
    compareProducts: data.compareProducts,
    fx: data.fx,
    groups: data.groups,
    listings: channelListings(now),
    plans: data.plans.map((plan) => ({ ...plan, sample: true as const })),
    officialQuotes: regionQuotes(now),
    models: officialModels(now),
    codingPlans: codingPlanRows(now),
    stations: stationRows(),
    relayQuotes: relayQuoteRows(now),
    modules: {
      channels: moduleStatus,
      officialPrices: moduleStatus,
      officialApi: moduleStatus,
      codingPlans: moduleStatus,
      relays: moduleStatus,
      fx: moduleStatus,
    },
  };
}

export function refreshCollectedRows(catalog: PriceCatalog, now: Date): PriceCatalog {
  const policy = freshnessPolicy();
  const listings = catalog.listings.map((item) => ({ ...item, freshness: freshnessOf(item.updatedAt, now, policy) }));
  const officialQuotes = catalog.officialQuotes.map((item) => ({ ...item, freshness: freshnessOf(item.updatedAt, now, policy) }));
  const models = catalog.models.map((item) => ({ ...item, freshness: freshnessOf(item.updatedAt, now, policy) }));
  const codingPlans = catalog.codingPlans.map((item) => ({ ...item, freshness: freshnessOf(item.updatedAt, now, policy) }));
  const stationMap = new Map(catalog.stations.map((station) => [station.id, station]));
  const relayQuotes = catalog.relayQuotes.map((raw) => finishQuote(raw, stationMap.get(raw.relayId), now));
  return { ...catalog, listings, officialQuotes, models, codingPlans, relayQuotes };
}

function finishQuote(raw: RelayQuote, station: RelayStation | undefined, now: Date): RelayQuote {
  const policy = freshnessPolicy();
  const freshness = freshnessOf(raw.updatedAt, now, policy);
  const kind = raw.quoteKind ?? "blended_ratio";
  if (kind !== "blended_ratio") {
    const missing = ["综合倍率（此条不是充值倍率）"];
    if (!raw.inputQuote) missing.push("输入价");
    if (!raw.outputQuote) missing.push("输出价");
    if (kind === "usd_credit" || kind === "cny_credit") missing.push("现金单位（这是额度）");
    return {
      ...raw,
      quoteKind: kind,
      topupRatio: null,
      modelRatio: null,
      blendedRatio: null,
      freshness,
      disclosureScore: raw.inputQuote && raw.outputQuote ? 35 : 15,
      missingFields: missing,
      tier: freshness === "fresh" || freshness === "aging" ? "unmonitored" : "stale",
    };
  }
  const disclosure = disclosureOf({
    topupRatio: raw.topupRatio,
    modelRatio: raw.modelRatio,
    upstream: raw.upstream,
    availability7d: raw.availability7d,
    sampleSize7d: raw.sampleSize7d,
    cacheDisclosed: raw.cacheDisclosed,
    refundPolicy: station?.refundPolicy ?? null,
    url: station?.url ?? null,
  });
  return {
    ...raw,
    quoteKind: kind,
    blendedRatio: blendedRatio(raw.topupRatio, raw.modelRatio),
    freshness,
    disclosureScore: disclosure.score,
    missingFields: disclosure.missing,
    tier: qualityTier({
      freshness,
      availability: raw.availability7d,
      sampleSize: raw.sampleSize7d,
      upstream: raw.upstream,
      cacheDisclosed: raw.cacheDisclosed,
      disclosureScore: disclosure.score,
    }),
  };
}

export class CatalogPriceDataSource implements PriceDataSource {
  constructor(private readonly load: (now: Date) => PriceCatalog | Promise<PriceCatalog>) {}

  private async read(now = new Date()): Promise<PriceCatalog> {
    return await this.load(now);
  }

  async responseSample(module: PriceModule): Promise<boolean> {
    const cat = await this.read();
    if (module === "meta" || module === "compare") {
      return Object.values(cat.modules).some((item) => item.sample);
    }
    if (module === "channels") return cat.modules.channels.sample;
    if (module === "official-prices") return cat.modules.officialPrices.sample;
    if (module === "official-api") return cat.modules.officialApi.sample;
    if (module === "official-api-plans") return cat.modules.codingPlans.sample;
    if (module === "relays") return cat.modules.relays.sample;
    return cat.modules.fx.sample;
  }

  async health(): Promise<SourceHealth> {
    const cat = await this.read();
    const times = cat.listings.map((item) => item.updatedAt).filter((item): item is string => Boolean(item)).sort();
    return {
      ok: true,
      id: cat.sourceId,
      name: cat.sourceName,
      lastSyncedAt: cat.mode === "fixture-clock" ? times.at(-1) ?? cat.generatedAt : cat.generatedAt,
      sample: await this.responseSample("meta"),
      mode: cat.mode,
    };
  }

  async getFx() {
    return (await this.read()).fx;
  }

  async getIndex(): Promise<CatalogIndex> {
    const cat = await this.read();
    return {
      generatedAt: cat.generatedAt,
      channelGroups: cat.groups.map((group) => ({ id: group.id, name: group.name, subtitle: group.subtitle, sample: cat.modules.channels.sample })),
      relays: cat.stations.map((station) => ({ id: station.id, name: station.name, subtitle: station.software, sample: station.sample })),
      officialPlans: cat.plans.map((plan) => ({ id: plan.id, name: plan.name, subtitle: plan.vendor, sample: plan.sample })),
    };
  }

  async getMeta(): Promise<MetaPayload> {
    const cat = await this.read();
    return {
      schemaVersion: SCHEMA_VERSION,
      sample: await this.responseSample("meta"),
      source: await this.health(),
      policy: freshnessPolicy(),
      fx: cat.fx,
      counts: {
        channelGroups: cat.groups.length,
        channelListings: cat.listings.length,
        officialPlans: cat.plans.length,
        officialModels: cat.models.length,
        codingPlans: cat.codingPlans.length,
        relays: cat.stations.length,
        relayQuotes: cat.relayQuotes.length,
      },
      compareProducts: cat.compareProducts,
      defaults: { channels: { shopKinds: ["platform"], includeOos: false, includeStale: false } },
      disclaimer: cat.disclaimer,
      modules: cat.modules,
      attributions: cat.attributions,
    };
  }

  async listChannelGroups(query: ChannelQuery) {
    const cat = await this.read();
    const all = cat.listings.filter((item) => matchListing(item, query));
    const groups = cat.groups.filter((group) => {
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
    const cat = await this.read();
    let items = cat.listings.filter((item) => matchListing(item, query) && query.shopKinds.includes(item.shopKind));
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
    const cat = await this.read();
    const fx = cat.fx.rate;
    const plans = cat.plans.filter((plan) => {
      if (query.product?.length && !query.product.includes(plan.product)) return false;
      return includesText(`${plan.name} ${plan.vendor}`, query.q ?? "");
    });
    const summaries: OfficialPlanSummary[] = plans.map((plan) => {
      const related = cat.officialQuotes.filter((quote) => quote.planId === plan.id);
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
    const cat = await this.read();
    if (!cat.plans.some((plan) => plan.id === planId)) throw new ApiError(404, "NOT_FOUND", "没有这个官方套餐");
    return cat.officialQuotes
      .filter((quote) => quote.planId === planId)
      .sort((a, b) => (a.usdAmount ?? Number.POSITIVE_INFINITY) - (b.usdAmount ?? Number.POSITIVE_INFINITY));
  }

  async listOfficialModels(query: ModelQuery): Promise<Page<OfficialModel>> {
    const cat = await this.read();
    const items = cat.models.filter((model) => {
      if (query.family?.length && !query.family.includes(model.family)) return false;
      return includesText(`${model.model} ${model.vendor} ${model.notes} ${model.provenance?.sourceSite ?? ""} ${model.priceLayer ?? ""}`, query.q ?? "");
    });
    items.sort((a, b) => a.model.localeCompare(b.model, "zh-CN") || a.id.localeCompare(b.id));
    return paginate(items, query.page, query.pageSize);
  }

  async listCodingPlans(query: ModelQuery): Promise<Page<CodingPlan>> {
    const cat = await this.read();
    const items = cat.codingPlans.filter((plan) => includesText(`${plan.name} ${plan.vendor} ${plan.models.join(" ")}`, query.q ?? ""));
    return paginate(items, query.page, query.pageSize);
  }

  async listRelayQuotes(query: RelayQuoteQuery): Promise<Page<RelayQuote>> {
    const cat = await this.read();
    let items = cat.relayQuotes.filter((quote) => matchQuote(quote, query));
    if (!query.includeStale) items = items.filter((quote) => quote.freshness === "fresh" || quote.freshness === "aging");
    items.sort((a, b) => sortQuote(a, b, query.sort));
    return paginate(items, query.page, query.pageSize);
  }

  async listRelayStations(query: RelayQuoteQuery): Promise<Page<RelayStationSummary>> {
    const cat = await this.read();
    const quotes = cat.relayQuotes.filter((quote) => matchQuote(quote, query));
    const rows = cat.stations
      .filter((station) => {
        if (query.relayId && station.id !== query.relayId) return false;
        const related = quotes.filter((quote) => quote.relayId === station.id);
        if (query.family?.length || query.upstream?.length || query.kind) return related.length > 0;
        return query.q ? related.length > 0 || includesText(station.name, query.q) : true;
      })
      .map((station) => stationSummary(station, quotes.filter((quote) => quote.relayId === station.id), query.includeStale));
    rows.sort((a, b) => TIER_RANK[a.bestTier] - TIER_RANK[b.bestTier] || a.name.localeCompare(b.name, "zh-CN"));
    return paginate(rows, query.page, query.pageSize);
  }

  async compare(product: string, research: boolean): Promise<CompareBoard> {
    const cat = await this.read();
    const meta = cat.compareProducts.find((item) => item.key === product);
    if (!meta) throw new ApiError(404, "NOT_FOUND", "没有这个对照商品");
    const fx = cat.fx;
    const plan = cat.plans.find((item) => item.compareKey === product);
    const officialPick = pickOfficialQuote(plan ? cat.officialQuotes.filter((quote) => quote.planId === plan.id) : [], research);
    const pool = cat.listings.filter((item) => item.compareKey === product);
    const flags = { includeOos: research, includeStale: research };
    const reliablePick = pickLowest(pool, { ...flags, shopKinds: ["platform"], deliveryTypes: ["recharge", "cdk"], warranty: "substantive" });
    const anyPick = pickLowest(pool, { ...flags, shopKinds: ["platform", "self_hosted"] });
    const officialCny = officialPick.winner?.usdAmount != null ? officialPick.winner.usdAmount * fx.rate : null;
    const usCny = plan ? plan.usBaselineUsd * fx.rate : null;
    const officialMissing = cat.modules.officialPrices.mode === "empty";
    const pack = <T,>(title: string, definition: string, item: T | null, cny: number | null, sample: boolean, unavailableReason?: string) => ({
      title,
      definition,
      item,
      priceCny: cny,
      priceUsd: cny == null ? null : cny / fx.rate,
      sample,
      unavailableReason,
    });
    const officialSample = Boolean(officialPick.winner?.sample);
    const reliableSample = Boolean(reliablePick.winner?.sample);
    const anySample = Boolean(anyPick.winner?.sample);
    const mockBoard = cat.modules.channels.mode === "mock" && cat.modules.officialPrices.mode === "mock";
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
        officialCny != null && officialSample,
        officialPick.winner ? undefined : officialMissing ? "没有合格的官方地区订阅标价，不用卡网价代替。" : undefined,
      ),
      reliable: pack(
        "最便宜的可靠渠道",
        "平台卡网、有货、未过期、代充或 CDK，并且质保写明掉订阅或封号。成品号、自建站、只保首登和未披露质保不进这一列。",
        reliablePick.winner ? listingColumn(reliablePick.winner) : null,
        reliablePick.winner?.priceCny ?? null,
        reliableSample && reliablePick.winner != null,
      ),
      anyChannel: pack(
        "最便宜的任意渠道",
        "有货且未过期即可，包含成品号、自建站和只保首登。它只说明标价可以多低，不说明能不能安心用。",
        anyPick.winner ? listingColumn(anyPick.winner) : null,
        anyPick.winner?.priceCny ?? null,
        anySample && anyPick.winner != null,
      ),
      excludedCheaper: anyPick.excluded.slice(0, 4).map((item) => ({
        ...item,
        productTitle: pool.find((row) => row.id === item.listingId)?.productTitle ?? item.listingId,
      })),
      sample: mockBoard || (officialCny != null && officialSample) || (reliablePick.winner?.sample ?? false) || (anyPick.winner?.sample ?? false),
    };
  }

  async getItems(ids: string[]): Promise<Comparable[]> {
    const cat = await this.read();
    const items: Comparable[] = [];
    for (const id of ids.slice(0, 3)) {
      const found = toComparable(cat, id);
      if (found) items.push(found);
    }
    return items;
  }

  async search(q: string): Promise<SearchHit[]> {
    const cat = await this.read();
    const query = q.trim();
    if (!query) return [];
    const hits: SearchHit[] = [];
    for (const group of cat.groups) {
      if (includesText(`${group.name} ${group.subtitle} ${group.tags.join(" ")}`, query)) {
        hits.push({ id: `channel-group:${group.id}`, type: "channel-group", module: "卡网订阅", title: group.name, subtitle: group.subtitle, href: `/channels/${group.id}` });
      }
    }
    for (const plan of cat.plans) {
      if (includesText(`${plan.name} ${plan.vendor}`, query)) {
        hits.push({ id: `official-plan:${plan.id}`, type: "official-plan", module: "官方订阅", title: plan.name, subtitle: plan.vendor, href: `/official-prices/${plan.id}` });
      }
    }
    for (const model of cat.models) {
      if (includesText(`${model.model} ${model.vendor} ${model.priceLayer ?? ""}`, query)) {
        hits.push({ id: `official-model:${model.id}`, type: "official-model", module: "官方 API", title: model.model, subtitle: `${model.vendor} · ${model.provenance?.sourceSite ?? ""}`, href: `/official-api?q=${encodeURIComponent(model.model)}` });
      }
    }
    for (const plan of cat.codingPlans) {
      if (includesText(`${plan.name} ${plan.vendor}`, query)) {
        hits.push({ id: `coding-plan:${plan.id}`, type: "coding-plan", module: "订阅额度", title: plan.name, subtitle: "不是 API token", href: `/official-api?tab=plans&plan=${plan.id}` });
      }
    }
    for (const station of cat.stations) {
      if (includesText(station.name, query)) {
        hits.push({ id: `relay-station:${station.id}`, type: "relay-station", module: "中转 API", title: station.name, subtitle: station.software, href: `/api-transit/${station.id}` });
      }
    }
    for (const quote of cat.relayQuotes) {
      if (includesText(`${quote.stationName} ${quote.modelName} ${quote.groupName}`, query)) {
        hits.push({
          id: `relay-quote:${quote.id}`,
          type: "relay-quote",
          module: quote.quoteKind && quote.quoteKind !== "blended_ratio" ? "渠道/额度" : "中转分组",
          title: quote.modelName,
          subtitle: `${quote.stationName} · ${quote.groupName}`,
          href: `/api-transit/${quote.relayId}?quote=${quote.id}`,
        });
      }
    }
    return hits.slice(0, 20);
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
    const cat = await this.read();
    const sample = cat.models.some((model) => model.sample) || cat.relayQuotes.some((quote) => quote.sample) || cat.modules.officialApi.sample || cat.modules.relays.sample;
    return {
      schemaVersion: SCHEMA_VERSION,
      sample,
      generatedAt: cat.generatedAt,
      fx: cat.fx,
      officialModels: cat.models.map((model) => ({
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
      relays: cat.relayQuotes.map((quote) => ({
        id: quote.id,
        station: quote.stationName,
        model: quote.modelName,
        family: quote.modelFamily,
        blended_ratio: quote.quoteKind && quote.quoteKind !== "blended_ratio" ? null : quote.blendedRatio,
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
  if (query.kind && (quote.quoteKind ?? "blended_ratio") !== query.kind) return false;
  return includesText(`${quote.stationName} ${quote.groupName} ${quote.modelName} ${quote.provenance?.note ?? ""}`, query.q ?? "");
}

function sortQuote(a: RelayQuote, b: RelayQuote, sort: RelayQuoteQuery["sort"]): number {
  if (sort === "blended") return (a.blendedRatio ?? Number.POSITIVE_INFINITY) - (b.blendedRatio ?? Number.POSITIVE_INFINITY);
  if (sort === "availability") return (b.availability7d ?? -1) - (a.availability7d ?? -1);
  if (sort === "disclosure") return b.disclosureScore - a.disclosureScore;
  if (sort === "updated") return byTime(a.updatedAt, b.updatedAt);
  return TIER_RANK[a.tier] - TIER_RANK[b.tier] || (a.blendedRatio ?? Number.POSITIVE_INFINITY) - (b.blendedRatio ?? Number.POSITIVE_INFINITY);
}

const MODEL_FAMILIES: ModelFamily[] = ["claude", "gpt", "gemini", "grok", "domestic", "other"];

function stationSummary(station: RelayStation, related: RelayQuote[], includeStale: boolean): RelayStationSummary {
  const families = [...new Set(related.map((quote) => quote.modelFamily))];
  const familyRange: RelayStationSummary["familyRange"] = {};
  for (const family of MODEL_FAMILIES) {
    const nums = related
      .filter((quote) => quote.modelFamily === family && quote.blendedRatio != null && (quote.quoteKind ?? "blended_ratio") === "blended_ratio" && (includeStale || quote.freshness === "fresh" || quote.freshness === "aging"))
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

function toComparable(cat: PriceCatalog, id: string): Comparable | null {
  const index = id.indexOf(":");
  const type = index < 0 ? "" : id.slice(0, index);
  const rawId = index < 0 ? id : id.slice(index + 1);
  const fx = cat.fx.rate;
  if (type === "channel-group") {
    const group = cat.groups.find((item) => item.id === rawId);
    if (!group) return null;
    const summary = summarizeGroup(group, cat.listings.filter((item) => item.groupId === group.id), {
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
      sample: summary.sample,
      provenance: summary.provenance,
      metrics: [
        { key: "price", label: "有货最低价", kind: "money-cny", amount: summary.lowest?.priceCny ?? null, text: null },
        { key: "warranty", label: "质保最低价", kind: "money-cny", amount: summary.warrantyLowest?.priceCny ?? null, text: null },
        { key: "stock", label: "有货 / 缺货", kind: "text", amount: null, text: `${summary.inStockCount} / ${summary.outOfStockCount}` },
        { key: "scope", label: "最低价质保", kind: "text", amount: null, text: summary.lowest ? WARRANTY_LABEL[summary.lowest.warrantyScope] : "未披露" },
      ],
    };
  }
  if (type === "official-plan") {
    const plan = cat.plans.find((item) => item.id === rawId);
    if (!plan) return null;
    const picked = pickOfficialQuote(cat.officialQuotes.filter((quote) => quote.planId === plan.id), false);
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
    const model = cat.models.find((item) => item.id === rawId);
    if (!model) return null;
    return {
      id,
      type,
      title: model.model,
      subtitle: `${model.vendor} · ${model.priceLayer === "openrouter_sync" ? "OpenRouter 同步价" : model.priceLayer === "inference_cash" ? "推理云现金价" : "API 现金价"}`,
      href: `/official-api?q=${encodeURIComponent(model.model)}`,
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
    const plan = cat.codingPlans.find((item) => item.id === rawId);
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
    const quote = cat.relayQuotes.find((item) => item.id === rawId);
    if (!quote) return null;
    const credit = quote.quoteKind && quote.quoteKind !== "blended_ratio";
    return {
      id,
      type,
      title: `${quote.stationName} · ${quote.modelName}`,
      subtitle: credit ? `${quote.groupName} · ${quote.quoteKind}` : quote.groupName,
      href: `/api-transit/${quote.relayId}?quote=${quote.id}`,
      freshness: quote.freshness,
      updatedAt: quote.updatedAt,
      sample: quote.sample,
      provenance: quote.provenance,
      metrics: credit
        ? [
            { key: "in", label: "输入", kind: "text", amount: quote.inputQuote?.amount ?? null, text: quote.inputQuote ? `${quote.inputQuote.amount} ${quote.inputQuote.unit}` : "未披露" },
            { key: "out", label: "输出", kind: "text", amount: quote.outputQuote?.amount ?? null, text: quote.outputQuote ? `${quote.outputQuote.amount} ${quote.outputQuote.unit}` : "未披露" },
            { key: "unit", label: "单位", kind: "text", amount: null, text: quote.quoteKind ?? "未知" },
            { key: "blend", label: "综合倍率", kind: "text", amount: null, text: "不适用" },
          ]
        : [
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
