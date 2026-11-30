import fs from "node:fs";

import { freshnessPolicy } from "./catalog";
import { blendedRatio, disclosureOf, freshnessOf, materializeTime, qualityTier } from "./pricing";
import type {
  ChannelGroup,
  ChannelListing,
  CodingPlan,
  Confidence,
  DataKind,
  DeliveryType,
  ForumPriceSignal,
  FxQuote,
  ImportSchemaVersion,
  ModelFamily,
  OfficialModel,
  OfficialPlan,
  OfficialQuote,
  PayBarrier,
  ProductFamily,
  Provenance,
  RatioBasis,
  RelayQuote,
  RelayStation,
  ShopKind,
  SignalModuleHint,
  StockStatus,
  StoreChannel,
  TokenRate,
  UpstreamType,
  WarrantyScope,
} from "./types";
import { FIXTURE_PROVENANCE, IMPORT_SCHEMA_VERSION, SCHEMA_VERSION } from "./types";

export class ImportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ImportError";
  }
}

export interface ValidatedImport {
  schemaVersion: ImportSchemaVersion;
  generatedAt: string | null;
  fx: FxQuote | null;
  channels: { groups: ChannelGroup[]; listings: ChannelListing[] } | null;
  officialPrices: { plans: OfficialPlan[]; quotes: OfficialQuote[] } | null;
  officialApi: { models: OfficialModel[]; plans: CodingPlan[] } | null;
  relays: { stations: RelayStation[]; quotes: RelayQuote[] } | null;
  signals: ForumPriceSignal[];
}

const LIVE_KINDS = new Set<DataKind>(["official", "collected", "manual"]);
const SHOP_KINDS = new Set<ShopKind>(["platform", "self_hosted"]);
const STOCKS = new Set<StockStatus>(["in_stock", "out_of_stock", "unknown"]);
const DELIVERIES = new Set<DeliveryType>(["recharge", "finished_account", "cdk", "seat", "other"]);
const WARRANTIES = new Set<WarrantyScope>(["subscription", "ban", "first_login", "none", "undisclosed"]);
const PRODUCTS = new Set<ProductFamily>(["chatgpt", "claude", "gemini", "grok", "kiro", "other"]);
const STORE_CHANNELS = new Set<StoreChannel>(["official_site", "app_store", "google_play"]);
const MODEL_FAMILIES = new Set<ModelFamily>(["claude", "gpt", "gemini", "grok", "domestic"]);
const UPSTREAMS = new Set<UpstreamType>(["official_relay", "cloud", "subscription_to_api", "kiro_or_ide", "reverse", "undisclosed"]);
const RATIO_BASES = new Set<RatioBasis>(["official_usd", "official_cny"]);
const HINTS = new Set<SignalModuleHint>(["channels", "official-prices", "official-api", "api-transit", "unknown"]);
const CONFIDENCE = new Set<Confidence>(["low", "medium", "high"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function asArray(value: unknown, label: string): unknown[] {
  if (value == null) return [];
  if (!Array.isArray(value)) throw new ImportError(`${label} 必须是数组`);
  return value;
}

function reqString(row: Record<string, unknown>, key: string, label: string): string {
  const value = row[key];
  if (typeof value !== "string" || !value.trim()) throw new ImportError(`${label} 缺少 ${key}`);
  return value.trim();
}

function optString(row: Record<string, unknown>, key: string): string | null {
  const value = row[key];
  if (value == null || value === "") return null;
  if (typeof value !== "string") throw new ImportError(`${key} 需要是字符串`);
  return value;
}

function reqNumber(row: Record<string, unknown>, key: string, label: string): number {
  const value = row[key];
  if (typeof value !== "number" || !Number.isFinite(value)) throw new ImportError(`${label} 的 ${key} 需要是有限数字`);
  return value;
}

function optNumber(row: Record<string, unknown>, key: string): number | null {
  const value = row[key];
  if (value == null) return null;
  if (typeof value !== "number" || !Number.isFinite(value)) throw new ImportError(`${key} 需要是数字或 null`);
  return value;
}

function oneOf<T extends string>(value: unknown, allowed: Set<T>, label: string): T {
  if (typeof value === "string" && allowed.has(value as T)) return value as T;
  throw new ImportError(`${label} 不在允许范围内：${String(value)}`);
}

export function isExampleUrl(value: string | null | undefined): boolean {
  if (!value) return false;
  try {
    const host = new URL(value).hostname.toLowerCase();
    return host === "example.com" || host.endsWith(".example.com") || host === "example.org" || host === "example.net";
  } catch {
    return false;
  }
}

function readProvenance(row: Record<string, unknown>, label: string, sample: boolean): Provenance | undefined {
  if (row.provenance == null) {
    if (!sample) throw new ImportError(`${label} 在 sample:false 时必须带 provenance.kind`);
    return undefined;
  }
  if (!isRecord(row.provenance)) throw new ImportError(`${label} 的 provenance 必须是对象`);
  const kind = row.provenance.kind;
  if (kind !== "sample" && kind !== "collected" && kind !== "official" && kind !== "manual") {
    throw new ImportError(`${label} 的 provenance.kind 无效`);
  }
  if (!sample && !LIVE_KINDS.has(kind)) {
    throw new ImportError(`${label} 标成真实数据时，provenance.kind 只能是 official、collected 或 manual`);
  }
  if (sample && kind !== "sample") {
    throw new ImportError(`${label} 仍是 sample 时，provenance.kind 必须是 sample`);
  }
  const confidence = row.provenance.confidence;
  if (confidence != null && !CONFIDENCE.has(confidence as Confidence)) {
    throw new ImportError(`${label} 的 confidence 无效`);
  }
  return {
    kind,
    sourceSite: typeof row.provenance.sourceSite === "string" ? row.provenance.sourceSite : undefined,
    sourceUrl: typeof row.provenance.sourceUrl === "string" ? row.provenance.sourceUrl : undefined,
    collector: typeof row.provenance.collector === "string" ? row.provenance.collector : undefined,
    collectedAt: typeof row.provenance.collectedAt === "string" ? row.provenance.collectedAt : undefined,
    confidence: confidence as Confidence | undefined,
    note: typeof row.provenance.note === "string" ? row.provenance.note : undefined,
  };
}

function timestampOf(row: Record<string, unknown>, now: Date): string | null {
  const updatedAt = row.updatedAt;
  if (typeof updatedAt === "string" && updatedAt.trim()) {
    const parsed = Date.parse(updatedAt);
    if (Number.isNaN(parsed)) throw new ImportError(`updatedAt 不是合法时间：${updatedAt}`);
    return new Date(parsed).toISOString();
  }
  if (typeof row.ageHours === "number") return materializeTime(row.ageHours, now);
  return null;
}

function classify(rows: Array<{ sample?: boolean }>, label: string): "empty" | "sample" | "live" {
  if (rows.length === 0) return "empty";
  const live = rows.filter((row) => row.sample === false);
  const sample = rows.filter((row) => row.sample !== false);
  if (live.length > 0 && sample.length > 0) {
    throw new ImportError(`${label} 同时有 sample:true 和 sample:false。这个模块要么整段采用导入，要么整段退回夹具，不能混装。`);
  }
  return live.length > 0 ? "live" : "sample";
}

function assertNotExample(url: string | null | undefined, label: string): void {
  if (isExampleUrl(url)) {
    throw new ImportError(`${label} 把 sample:false 用在 example.com 链接上。这看起来像夹具，不能当成真实来源。`);
  }
}

function tokenRate(value: unknown, label: string): TokenRate | null {
  if (value == null) return null;
  if (!isRecord(value)) throw new ImportError(`${label} 需要是 { amount, currency }`);
  const currency = value.currency;
  if (currency !== "CNY" && currency !== "USD") throw new ImportError(`${label} 的货币只能是 CNY 或 USD`);
  if (typeof value.amount !== "number" || !Number.isFinite(value.amount)) throw new ImportError(`${label} 的 amount 无效`);
  return { amount: value.amount, currency };
}

function readGroup(row: unknown): ChannelGroup {
  if (!isRecord(row)) throw new ImportError("商品组必须是对象");
  return {
    id: reqString(row, "id", "商品组"),
    compareKey: reqString(row, "compareKey", "商品组"),
    platform: oneOf(row.platform, PRODUCTS, "商品组 platform"),
    name: reqString(row, "name", "商品组"),
    subtitle: typeof row.subtitle === "string" ? row.subtitle : "",
    tags: Array.isArray(row.tags) ? row.tags.filter((item): item is string => typeof item === "string") : [],
  };
}

function readListing(row: unknown, groups: Map<string, ChannelGroup>, now: Date): ChannelListing {
  if (!isRecord(row)) throw new ImportError("卡网报价必须是对象");
  const id = reqString(row, "id", "卡网报价");
  const sample = row.sample === false ? false : true;
  const provenance = readProvenance(row, `卡网报价 ${id}`, sample);
  const purchaseUrl = reqString(row, "purchaseUrl", `卡网报价 ${id}`);
  if (!sample) assertNotExample(purchaseUrl, `卡网报价 ${id}`);
  const group = groups.get(reqString(row, "groupId", `卡网报价 ${id}`));
  if (!group) throw new ImportError(`卡网报价 ${id} 的 groupId 没有对应商品组`);
  const updatedAt = timestampOf(row, now);
  return {
    id,
    groupId: group.id,
    groupName: group.name,
    compareKey: group.compareKey,
    platform: group.platform,
    shopName: reqString(row, "shopName", `卡网报价 ${id}`),
    platformName: reqString(row, "platformName", `卡网报价 ${id}`),
    shopKind: oneOf(row.shopKind, SHOP_KINDS, `卡网报价 ${id} shopKind`),
    productTitle: reqString(row, "productTitle", `卡网报价 ${id}`),
    priceCny: optNumber(row, "priceCny"),
    stock: oneOf(row.stock, STOCKS, `卡网报价 ${id} stock`),
    updatedAt,
    purchaseUrl,
    deliveryType: oneOf(row.deliveryType, DELIVERIES, `卡网报价 ${id} deliveryType`),
    warrantyKeywords: Array.isArray(row.warrantyKeywords) ? row.warrantyKeywords.filter((item): item is string => typeof item === "string") : [],
    warrantyScope: oneOf(row.warrantyScope, WARRANTIES, `卡网报价 ${id} warrantyScope`),
    warrantyDays: optNumber(row, "warrantyDays"),
    freshness: freshnessOf(updatedAt, now, freshnessPolicy()),
    sample,
    provenance: provenance ?? (sample ? FIXTURE_PROVENANCE : undefined),
  };
}

function readPlan(row: unknown): OfficialPlan {
  if (!isRecord(row)) throw new ImportError("官方套餐必须是对象");
  const id = reqString(row, "id", "官方套餐");
  const sample = row.sample === false ? false : true;
  const sourceUrl = reqString(row, "sourceUrl", `官方套餐 ${id}`);
  if (!sample) assertNotExample(sourceUrl, `官方套餐 ${id}`);
  return {
    id,
    compareKey: reqString(row, "compareKey", `官方套餐 ${id}`),
    product: oneOf(row.product, PRODUCTS, `官方套餐 ${id} product`),
    vendor: reqString(row, "vendor", `官方套餐 ${id}`),
    name: reqString(row, "name", `官方套餐 ${id}`),
    cycle: row.cycle === "annual" ? "annual" : "monthly",
    usBaselineUsd: reqNumber(row, "usBaselineUsd", `官方套餐 ${id}`),
    sourceUrl,
    sample,
    provenance: readProvenance(row, `官方套餐 ${id}`, sample) ?? (sample ? FIXTURE_PROVENANCE : undefined),
  };
}

function readQuote(row: unknown, plans: Map<string, OfficialPlan>, now: Date): OfficialQuote {
  if (!isRecord(row)) throw new ImportError("官方地区价必须是对象");
  const id = reqString(row, "id", "官方地区价");
  const sample = row.sample === false ? false : true;
  const sourceUrl = reqString(row, "sourceUrl", `官方地区价 ${id}`);
  if (!sample) assertNotExample(sourceUrl, `官方地区价 ${id}`);
  const planId = reqString(row, "planId", `官方地区价 ${id}`);
  if (!plans.has(planId)) throw new ImportError(`官方地区价 ${id} 的 planId 没有对应套餐`);
  const updatedAt = timestampOf(row, now);
  const barriers = Array.isArray(row.barriers) ? row.barriers.map((item) => oneOf(item, new Set<PayBarrier>(["foreign_card", "regional_ip", "store_region", "tax_extra", "eligibility"]), "支付门槛")) : [];
  return {
    id,
    planId,
    regionCode: reqString(row, "regionCode", `官方地区价 ${id}`),
    regionName: reqString(row, "regionName", `官方地区价 ${id}`),
    channel: oneOf(row.channel, STORE_CHANNELS, `官方地区价 ${id} channel`),
    localAmount: reqNumber(row, "localAmount", `官方地区价 ${id}`),
    localCurrency: reqString(row, "localCurrency", `官方地区价 ${id}`),
    usdAmount: optNumber(row, "usdAmount"),
    barriers,
    updatedAt,
    freshness: freshnessOf(updatedAt, now, freshnessPolicy()),
    sourceUrl,
    eligible: row.eligible !== false,
    note: typeof row.note === "string" ? row.note : "",
    sample,
    provenance: readProvenance(row, `官方地区价 ${id}`, sample) ?? (sample ? FIXTURE_PROVENANCE : undefined),
  };
}

function readModel(row: unknown, now: Date): OfficialModel {
  if (!isRecord(row)) throw new ImportError("官方模型必须是对象");
  const id = reqString(row, "id", "官方模型");
  const sample = row.sample === false ? false : true;
  const sourceUrl = reqString(row, "sourceUrl", `官方模型 ${id}`);
  if (!sample) assertNotExample(sourceUrl, `官方模型 ${id}`);
  const updatedAt = timestampOf(row, now);
  return {
    id,
    vendor: reqString(row, "vendor", `官方模型 ${id}`),
    family: oneOf(row.family, MODEL_FAMILIES, `官方模型 ${id} family`),
    model: reqString(row, "model", `官方模型 ${id}`),
    inputPerMTok: tokenRate(row.inputPerMTok, `官方模型 ${id} 输入价`),
    outputPerMTok: tokenRate(row.outputPerMTok, `官方模型 ${id} 输出价`),
    cacheReadPerMTok: tokenRate(row.cacheReadPerMTok, `官方模型 ${id} 缓存读`),
    cacheWritePerMTok: tokenRate(row.cacheWritePerMTok, `官方模型 ${id} 缓存写`),
    cacheDisclosed: row.cacheDisclosed === true,
    updatedAt,
    freshness: freshnessOf(updatedAt, now, freshnessPolicy()),
    sourceUrl,
    notes: typeof row.notes === "string" ? row.notes : "",
    sample,
    provenance: readProvenance(row, `官方模型 ${id}`, sample) ?? (sample ? FIXTURE_PROVENANCE : undefined),
  };
}

function readCodingPlan(row: unknown, now: Date): CodingPlan {
  if (!isRecord(row)) throw new ImportError("Coding Plan 必须是对象");
  const id = reqString(row, "id", "Coding Plan");
  if (row.notApiTokens === false) throw new ImportError(`${id} 不能把网页订阅月费写成 API token`);
  const sample = row.sample === false ? false : true;
  const sourceUrl = reqString(row, "sourceUrl", id);
  if (!sample) assertNotExample(sourceUrl, id);
  const updatedAt = timestampOf(row, now);
  const quotas = isRecord(row.quotas) ? row.quotas : {};
  const fee = isRecord(row.monthlyFee) ? tokenRate(row.monthlyFee, `${id} 月费`) : null;
  return {
    id,
    vendor: reqString(row, "vendor", id),
    name: reqString(row, "name", id),
    kind: row.kind === "web_subscription" ? "web_subscription" : "coding_plan",
    monthlyFee: fee,
    quotas: {
      window5h: typeof quotas.window5h === "string" ? quotas.window5h : null,
      week: typeof quotas.week === "string" ? quotas.week : null,
      month: typeof quotas.month === "string" ? quotas.month : null,
    },
    models: Array.isArray(row.models) ? row.models.filter((item): item is string => typeof item === "string") : [],
    limits: typeof row.limits === "string" ? row.limits : "",
    notApiTokens: true,
    updatedAt,
    freshness: freshnessOf(updatedAt, now, freshnessPolicy()),
    sourceUrl,
    sample,
    provenance: readProvenance(row, id, sample) ?? (sample ? FIXTURE_PROVENANCE : undefined),
  };
}

function readStation(row: unknown): RelayStation {
  if (!isRecord(row)) throw new ImportError("中转站必须是对象");
  const id = reqString(row, "id", "中转站");
  const sample = row.sample === false ? false : true;
  const url = optString(row, "url");
  if (!sample) assertNotExample(url, `中转站 ${id}`);
  return {
    id,
    name: reqString(row, "name", `中转站 ${id}`),
    software: typeof row.software === "string" ? row.software : "",
    url,
    minTopupCny: optNumber(row, "minTopupCny"),
    refundPolicy: optString(row, "refundPolicy"),
    balanceExpiry: optString(row, "balanceExpiry"),
    sample,
    provenance: readProvenance(row, `中转站 ${id}`, sample) ?? (sample ? FIXTURE_PROVENANCE : undefined),
  };
}

function readRelayQuote(row: unknown, stations: Map<string, RelayStation>, now: Date): RelayQuote {
  if (!isRecord(row)) throw new ImportError("中转分组必须是对象");
  const id = reqString(row, "id", "中转分组");
  const sample = row.sample === false ? false : true;
  const relayId = reqString(row, "relayId", `中转分组 ${id}`);
  const station = stations.get(relayId);
  if (!station) throw new ImportError(`中转分组 ${id} 的 relayId 没有对应站点`);
  if (!sample) assertNotExample(station.url, `中转分组 ${id}`);
  const updatedAt = timestampOf(row, now);
  const checkedAt = timestampOf({ updatedAt: row.checkedAt ?? null, ageHours: row.checkedAgeHours }, now);
  const topupRatio = optNumber(row, "topupRatio");
  const modelRatio = optNumber(row, "modelRatio");
  const upstream = oneOf(row.upstream ?? "undisclosed", UPSTREAMS, `中转分组 ${id} upstream`);
  const availability7d = optNumber(row, "availability7d");
  const sampleSize7d = optNumber(row, "sampleSize7d");
  const cacheDisclosed = row.cacheDisclosed === true;
  const freshness = freshnessOf(updatedAt, now, freshnessPolicy());
  const disclosure = disclosureOf({
    topupRatio,
    modelRatio,
    upstream,
    availability7d,
    sampleSize7d,
    cacheDisclosed,
    refundPolicy: station.refundPolicy,
    url: station.url,
  });
  return {
    id,
    relayId,
    stationName: station.name,
    groupName: reqString(row, "groupName", `中转分组 ${id}`),
    modelFamily: oneOf(row.modelFamily, MODEL_FAMILIES, `中转分组 ${id} modelFamily`),
    modelName: reqString(row, "modelName", `中转分组 ${id}`),
    topupRatio,
    modelRatio,
    blendedRatio: blendedRatio(topupRatio, modelRatio),
    ratioBasis: oneOf(row.ratioBasis ?? "official_usd", RATIO_BASES, `中转分组 ${id} ratioBasis`),
    cacheReadRatio: optNumber(row, "cacheReadRatio"),
    cacheWriteRatio: optNumber(row, "cacheWriteRatio"),
    cacheDisclosed,
    upstream,
    availability7d,
    sampleSize7d,
    updatedAt,
    checkedAt,
    freshness,
    disclosureScore: disclosure.score,
    missingFields: disclosure.missing,
    tier: qualityTier({
      freshness,
      availability: availability7d,
      sampleSize: sampleSize7d,
      upstream,
      cacheDisclosed,
      disclosureScore: disclosure.score,
    }),
    sample,
    provenance: readProvenance(row, `中转分组 ${id}`, sample) ?? (sample ? FIXTURE_PROVENANCE : undefined),
  };
}

function readSignal(row: unknown): ForumPriceSignal {
  if (!isRecord(row)) throw new ImportError("论坛线索必须是对象");
  const sourceUrl = reqString(row, "sourceUrl", "论坛线索");
  const sourceSite = reqString(row, "sourceSite", "论坛线索");
  const title = reqString(row, "title", "论坛线索");
  const collectedAt = reqString(row, "collectedAt", "论坛线索");
  const recordType = row.recordType === "comment" ? "comment" : "topic";
  const provenance = readProvenance({ ...row, sample: false, provenance: row.provenance ?? { kind: "collected", sourceSite, sourceUrl, collectedAt, confidence: "low" } }, `论坛线索 ${title}`, false);
  if (!provenance || provenance.kind !== "collected") {
    throw new ImportError(`论坛线索「${title}」的 provenance.kind 必须是 collected`);
  }
  const confidence = CONFIDENCE.has(row.confidence as Confidence) ? (row.confidence as Confidence) : "low";
  if (row.sample === true) throw new ImportError(`论坛线索「${title}」不能标成 sample。线索不是夹具价格，也不该伪装成官方价。`);
  return {
    id: typeof row.id === "string" && row.id.trim() ? row.id.trim() : `${sourceSite}:${recordType}:${sourceUrl}`,
    recordType,
    sourceSite,
    sourceUrl,
    title,
    author: typeof row.author === "string" ? row.author : undefined,
    category: typeof row.category === "string" ? row.category : undefined,
    publishedAt: typeof row.publishedAt === "string" ? row.publishedAt : undefined,
    collectedAt,
    excerpt: typeof row.excerpt === "string" ? row.excerpt : undefined,
    moduleHint: HINTS.has(row.moduleHint as SignalModuleHint) ? (row.moduleHint as SignalModuleHint) : "unknown",
    confidence,
    extracted: isRecord(row.extracted)
      ? {
          priceCny: typeof row.extracted.priceCny === "number" ? row.extracted.priceCny : undefined,
          currency: row.extracted.currency === "USD" || row.extracted.currency === "CNY" ? row.extracted.currency : undefined,
          shopName: typeof row.extracted.shopName === "string" ? row.extracted.shopName : undefined,
          productText: typeof row.extracted.productText === "string" ? row.extracted.productText : undefined,
          ratio: typeof row.extracted.ratio === "number" ? row.extracted.ratio : undefined,
        }
      : undefined,
    sample: false,
    provenance: { ...provenance, confidence },
  };
}

function readFx(value: unknown): FxQuote | null {
  if (!isRecord(value) || Object.keys(value).length === 0) return null;
  if (typeof value.source !== "string" || !value.source.trim() || typeof value.asOf !== "string" || !value.asOf.trim()) {
    return null;
  }
  if (typeof value.rate !== "number" || !Number.isFinite(value.rate) || value.rate <= 0) {
    throw new ImportError("导入汇率的 rate 必须是正数");
  }
  const sample = value.sample !== false;
  if (!sample && /示例|夹具|fixture|example/i.test(value.source)) {
    throw new ImportError("汇率 sample:false 的来源说明仍像示例夹具，不能当成实时汇率");
  }
  const provenance = readProvenance(value, "汇率", sample);
  return {
    base: "USD",
    quote: "CNY",
    rate: value.rate,
    asOf: value.asOf.trim(),
    source: value.source.trim(),
    sample,
    provenance: provenance ?? (sample ? FIXTURE_PROVENANCE : { kind: "official", sourceSite: value.source.trim(), collectedAt: value.asOf.trim(), confidence: "medium" }),
  };
}

export function validateImportDocument(input: unknown, now = new Date()): ValidatedImport {
  if (!isRecord(input)) throw new ImportError("导入文件必须是 JSON 对象");
  if (input.schemaVersion !== SCHEMA_VERSION && input.schemaVersion !== IMPORT_SCHEMA_VERSION) {
    throw new ImportError("导入文件的 schemaVersion 只能是 1.0.0 或 1.1.0");
  }
  let generatedAt: string | null = null;
  if (typeof input.generatedAt === "string" && input.generatedAt.trim()) {
    const parsed = Date.parse(input.generatedAt);
    if (Number.isNaN(parsed)) throw new ImportError("generatedAt 不是合法时间");
    generatedAt = new Date(parsed).toISOString();
  }

  const channelsRaw = isRecord(input.channels) ? input.channels : {};
  const groupRows = asArray(channelsRaw.groups, "channels.groups").map(readGroup);
  const groups = new Map(groupRows.map((group) => [group.id, group]));
  const listingRows = asArray(channelsRaw.listings, "channels.listings").map((row) => readListing(row, groups, now));
  const channelClass = classify(listingRows, "卡网");
  if (channelClass === "live" && groupRows.length === 0) throw new ImportError("卡网有真实报价，但没有商品组");

  const officialRaw = isRecord(input.officialPrices) ? input.officialPrices : {};
  const planRows = asArray(officialRaw.plans, "officialPrices.plans").map(readPlan);
  const planMap = new Map(planRows.map((plan) => [plan.id, plan]));
  const quoteRows = asArray(officialRaw.quotes, "officialPrices.quotes").map((row) => readQuote(row, planMap, now));
  const officialClass = classify([...planRows, ...quoteRows], "官方订阅");
  if (officialClass === "live" && (planRows.length === 0 || quoteRows.length === 0)) {
    throw new ImportError("官方订阅要整段采用时，套餐和地区价都不能空");
  }

  const apiRaw = isRecord(input.officialApi) ? input.officialApi : {};
  const modelRows = asArray(apiRaw.models, "officialApi.models").map((row) => readModel(row, now));
  const codingRows = asArray(apiRaw.plans, "officialApi.plans").map((row) => readCodingPlan(row, now));
  const apiClass = classify([...modelRows, ...codingRows], "官方 API");

  const relayRaw = isRecord(input.relays) ? input.relays : {};
  const stationRows = asArray(relayRaw.stations, "relays.stations").map(readStation);
  const stationMap = new Map(stationRows.map((station) => [station.id, station]));
  const relayQuotes = asArray(relayRaw.quotes, "relays.quotes").map((row) => readRelayQuote(row, stationMap, now));
  const relayClass = classify([...stationRows, ...relayQuotes], "中转");
  if (relayClass === "live" && relayQuotes.length === 0) throw new ImportError("中转模块标成真实数据时，至少要有一条分组报价");

  const signals = asArray(input.signals, "signals").map(readSignal);
  const signalIds = new Set(signals.map((signal) => signal.id));
  const priceIds = [
    ...listingRows.map((row) => row.id),
    ...quoteRows.map((row) => row.id),
    ...modelRows.map((row) => row.id),
    ...relayQuotes.map((row) => row.id),
  ];
  for (const id of priceIds) {
    if (signalIds.has(id)) throw new ImportError(`线索 ${id} 不能同时出现在价格模块里`);
  }

  return {
    schemaVersion: input.schemaVersion,
    generatedAt,
    fx: readFx(input.fx),
    channels: channelClass === "live" ? { groups: groupRows, listings: listingRows } : null,
    officialPrices: officialClass === "live" ? { plans: planRows, quotes: quoteRows } : null,
    officialApi: apiClass === "live" ? { models: modelRows, plans: codingRows } : null,
    relays: relayClass === "live" ? { stations: stationRows, quotes: relayQuotes } : null,
    signals,
  };
}

interface CacheEntry {
  key: string;
  document: ValidatedImport;
}

let cache: CacheEntry | null = null;

export function loadImportDocument(filePath: string, now = new Date()): ValidatedImport {
  if (!fs.existsSync(filePath)) {
    throw new ImportError(`找不到导入文件 ${filePath}。PRICE_DATA_SOURCE=file 不会静默退回夹具来冒充官方价。`);
  }
  const stat = fs.statSync(filePath);
  const key = `${filePath}:${stat.mtimeMs}:${stat.size}`;
  if (cache?.key === key) return cache.document;
  let parsed: unknown;
  try {
    parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    throw new ImportError(`导入文件不是合法 JSON：${filePath}`);
  }
  const document = validateImportDocument(parsed, now);
  cache = { key, document };
  return document;
}

export function clearImportCache(): void {
  cache = null;
}
