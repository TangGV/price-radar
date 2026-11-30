export const SCHEMA_VERSION = "1.0.0" as const;

/** 导入文件可以使用 1.1.0。HTTP 信封保持 1.0.0，新字段都是可选的，旧上游不会被打断。 */
export const IMPORT_SCHEMA_VERSION = "1.1.0" as const;

export type SchemaVersion = typeof SCHEMA_VERSION;

export type ImportSchemaVersion = typeof SCHEMA_VERSION | typeof IMPORT_SCHEMA_VERSION;

export type Currency = "CNY" | "USD";

export type DataKind = "sample" | "collected" | "official" | "manual";

export type Confidence = "low" | "medium" | "high";

export interface Provenance {
  kind: DataKind;
  /** 例如 nodeseek、v2ex、linux.do、openai、anthropic、lead-scraper */
  sourceSite?: string;
  sourceUrl?: string;
  collector?: string;
  /** ISO 时间 */
  collectedAt?: string;
  confidence?: Confidence;
  note?: string;
}

export const FIXTURE_PROVENANCE: Provenance = {
  kind: "sample",
  sourceSite: "fixture",
  collector: "price-radar-fixtures",
  confidence: "low",
  note: "示例夹具，不是实时官方价、卡网库存、中转倍率或汇率",
};

export type StockStatus = "in_stock" | "out_of_stock" | "unknown";

export type Freshness = "fresh" | "aging" | "stale" | "unknown";

export type ShopKind = "platform" | "self_hosted";

export type DeliveryType = "recharge" | "finished_account" | "cdk" | "seat" | "other";

export type WarrantyScope = "subscription" | "ban" | "first_login" | "none" | "undisclosed";

export type ProductFamily = "chatgpt" | "claude" | "gemini" | "grok" | "kiro" | "other";

export type ModelFamily = "claude" | "gpt" | "gemini" | "grok" | "domestic";

export type StoreChannel = "official_site" | "app_store" | "google_play";

export type PayBarrier =
  | "foreign_card"
  | "regional_ip"
  | "store_region"
  | "tax_extra"
  | "eligibility";

export type UpstreamType =
  | "official_relay"
  | "cloud"
  | "subscription_to_api"
  | "kiro_or_ide"
  | "reverse"
  | "undisclosed";

export type RatioBasis = "official_usd" | "official_cny";

export type QualityTier =
  | "preferred"
  | "good"
  | "usable"
  | "low_sample"
  | "unmonitored"
  | "stale";

export type ItemType =
  | "channel-group"
  | "channel-listing"
  | "official-plan"
  | "official-model"
  | "coding-plan"
  | "relay-quote"
  | "relay-station"
  | "forum-signal";

export interface FxQuote {
  base: "USD";
  quote: "CNY";
  /** 1 USD = rate CNY */
  rate: number;
  asOf: string;
  source: string;
  sample: boolean;
  provenance?: Provenance;
}

export interface FreshnessPolicy {
  freshWithinHours: number;
  staleAfterHours: number;
}

export interface TokenRate {
  amount: number;
  currency: Currency;
}

export interface ChannelGroup {
  id: string;
  compareKey: string;
  platform: ProductFamily;
  name: string;
  subtitle: string;
  tags: string[];
}

export interface ChannelListing {
  id: string;
  groupId: string;
  groupName: string;
  compareKey: string;
  platform: ProductFamily;
  shopName: string;
  platformName: string;
  shopKind: ShopKind;
  productTitle: string;
  priceCny: number | null;
  stock: StockStatus;
  updatedAt: string | null;
  purchaseUrl: string;
  deliveryType: DeliveryType;
  warrantyKeywords: string[];
  warrantyScope: WarrantyScope;
  warrantyDays: number | null;
  freshness: Freshness;
  sample: boolean;
  provenance?: Provenance;
}

export interface QuoteRef {
  listingId: string;
  priceCny: number;
  shopName: string;
  productTitle: string;
  updatedAt: string | null;
  freshness: Freshness;
  shopKind: ShopKind;
  deliveryType: DeliveryType;
  warrantyScope: WarrantyScope;
  stock: StockStatus;
}

export interface ExcludedCheaper {
  listingId: string;
  priceCny: number;
  reasons: string[];
}

export interface ChannelGroupSummary extends ChannelGroup {
  sample: boolean;
  provenance?: Provenance;
  listingCount: number;
  inStockCount: number;
  outOfStockCount: number;
  lowest: QuoteRef | null;
  warrantyLowest: QuoteRef | null;
  cheaperExcluded: ExcludedCheaper[];
  selfHostedCheaperHidden: boolean;
  lowestWarrantyWeak: boolean;
}

export interface OfficialPlan {
  id: string;
  compareKey: string;
  product: ProductFamily;
  vendor: string;
  name: string;
  cycle: "monthly" | "annual";
  usBaselineUsd: number;
  sourceUrl: string;
  sample: boolean;
  provenance?: Provenance;
}

export interface OfficialQuote {
  id: string;
  planId: string;
  regionCode: string;
  regionName: string;
  channel: StoreChannel;
  localAmount: number;
  localCurrency: string;
  usdAmount: number | null;
  barriers: PayBarrier[];
  updatedAt: string | null;
  freshness: Freshness;
  sourceUrl: string;
  eligible: boolean;
  note: string;
  sample: boolean;
  provenance?: Provenance;
}

export interface OfficialPlanSummary extends OfficialPlan {
  quoteCount: number;
  lowest: {
    quoteId: string;
    regionName: string;
    channel: StoreChannel;
    usdAmount: number;
    cnyAmount: number;
    updatedAt: string | null;
    freshness: Freshness;
    barriers: PayBarrier[];
    savingsVsUs: number | null;
  } | null;
  usBaselineCny: number;
  cheaperExcluded: Array<{ quoteId: string; usdAmount: number; reasons: string[] }>;
}

export interface OfficialModel {
  id: string;
  vendor: string;
  family: ModelFamily;
  model: string;
  inputPerMTok: TokenRate | null;
  outputPerMTok: TokenRate | null;
  cacheReadPerMTok: TokenRate | null;
  cacheWritePerMTok: TokenRate | null;
  cacheDisclosed: boolean;
  updatedAt: string | null;
  freshness: Freshness;
  sourceUrl: string;
  notes: string;
  sample: boolean;
  provenance?: Provenance;
}

export interface CodingPlan {
  id: string;
  vendor: string;
  name: string;
  kind: "web_subscription" | "coding_plan";
  monthlyFee: { amount: number; currency: Currency } | null;
  quotas: { window5h: string | null; week: string | null; month: string | null };
  models: string[];
  limits: string;
  notApiTokens: true;
  updatedAt: string | null;
  freshness: Freshness;
  sourceUrl: string;
  sample: boolean;
  provenance?: Provenance;
}

export interface RelayStation {
  id: string;
  name: string;
  software: string;
  url: string | null;
  minTopupCny: number | null;
  refundPolicy: string | null;
  balanceExpiry: string | null;
  sample: boolean;
  provenance?: Provenance;
}

export interface RelayQuote {
  id: string;
  relayId: string;
  stationName: string;
  groupName: string;
  modelFamily: ModelFamily;
  modelName: string;
  /** 充值倍率：买到站内 1 美元额度要花的人民币。国产人民币口径时表示买到 1 元官方额度要花的人民币。 */
  topupRatio: number | null;
  modelRatio: number | null;
  blendedRatio: number | null;
  ratioBasis: RatioBasis;
  cacheReadRatio: number | null;
  cacheWriteRatio: number | null;
  cacheDisclosed: boolean;
  upstream: UpstreamType;
  availability7d: number | null;
  sampleSize7d: number | null;
  updatedAt: string | null;
  checkedAt: string | null;
  freshness: Freshness;
  disclosureScore: number;
  missingFields: string[];
  tier: QualityTier;
  sample: boolean;
  provenance?: Provenance;
}

export interface RelayStationSummary extends RelayStation {
  quoteCount: number;
  families: ModelFamily[];
  /** 各模型族的综合倍率区间。缺失族为 null，不能拿全站最低倍率做决定。 */
  familyRange: Partial<Record<ModelFamily, { min: number; max: number } | null>>;
  bestTier: QualityTier;
  disclosureScore: number;
  missingFields: string[];
  availability7d: number | null;
  sampleSize7d: number | null;
  updatedAt: string | null;
  freshness: Freshness;
}

export interface CompareColumn<T> {
  title: string;
  definition: string;
  item: T | null;
  priceCny: number | null;
  priceUsd: number | null;
  sample: boolean;
  provenance?: Provenance;
}

export interface CompareBoard {
  product: string;
  label: string;
  vendor: string;
  research: boolean;
  fx: FxQuote;
  official: CompareColumn<{
    planId: string;
    quoteId: string;
    regionName: string;
    channel: StoreChannel;
    barriers: PayBarrier[];
    freshness: Freshness;
    updatedAt: string | null;
    usBaselineUsd: number;
    savingsVsUs: number | null;
  }>;
  reliable: CompareColumn<{
    listingId: string;
    groupId: string;
    shopName: string;
    productTitle: string;
    deliveryType: DeliveryType;
    warrantyScope: WarrantyScope;
    shopKind: ShopKind;
    freshness: Freshness;
    updatedAt: string | null;
  }>;
  anyChannel: CompareColumn<{
    listingId: string;
    groupId: string;
    shopName: string;
    productTitle: string;
    deliveryType: DeliveryType;
    warrantyScope: WarrantyScope;
    shopKind: ShopKind;
    freshness: Freshness;
    updatedAt: string | null;
  }>;
  excludedCheaper: Array<{ priceCny: number; reasons: string[]; listingId: string; productTitle: string }>;
  sample: boolean;
  provenance?: Provenance;
}

export interface Metric {
  key: string;
  label: string;
  kind: "money-cny" | "money-usd" | "text" | "ratio" | "pct";
  amount: number | null;
  text: string | null;
}

export interface Comparable {
  id: string;
  type: ItemType;
  title: string;
  subtitle: string;
  href: string;
  freshness: Freshness;
  updatedAt: string | null;
  metrics: Metric[];
  sample: boolean;
  provenance?: Provenance;
}

export interface SearchHit {
  id: string;
  type: ItemType;
  module: string;
  title: string;
  subtitle: string;
  href: string;
  /** 论坛线索只供研究，不是可买商品。 */
  research?: boolean;
}

export type ReportReason =
  | "not_as_described"
  | "suspected_fraud"
  | "stale_or_oos"
  | "wrong_price"
  | "other";

export type ReportTarget =
  | "channel_listing"
  | "channel_group"
  | "relay_quote"
  | "relay_station"
  | "official_plan";

export interface ReportInput {
  targetType: ReportTarget;
  targetId: string;
  reason: ReportReason;
  detail: string;
  contact?: string;
}

export interface ListingReport extends ReportInput {
  id: string;
  createdAt: string;
  status: "received";
}

export interface SourceHealth {
  ok: boolean;
  id: string;
  name: string;
  lastSyncedAt: string;
  sample: boolean;
  mode: "fixture-clock" | "remote" | "file";
}

export interface ModuleSource {
  mode: "mock" | "imported" | "http";
  sample: boolean;
}

export interface SignalModuleSource {
  mode: "none" | "imported" | "http";
  count: number;
}

export interface MetaPayload {
  schemaVersion: SchemaVersion;
  sample: boolean;
  source: SourceHealth;
  policy: FreshnessPolicy;
  fx: FxQuote;
  counts: {
    channelGroups: number;
    channelListings: number;
    officialPlans: number;
    officialModels: number;
    codingPlans: number;
    relays: number;
    relayQuotes: number;
  };
  compareProducts: Array<{ key: string; label: string; vendor: string }>;
  defaults: {
    channels: {
      shopKinds: ShopKind[];
      includeOos: boolean;
      includeStale: boolean;
    };
  };
  disclaimer: string;
  /** 任一仍在展示的价格模块来自夹具时，sample 必须为 true。 */
  modules: {
    channels: ModuleSource;
    officialPrices: ModuleSource;
    officialApi: ModuleSource;
    relays: ModuleSource;
    signals: SignalModuleSource;
  };
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ExportSnapshot {
  schemaVersion: SchemaVersion;
  sample: boolean;
  generatedAt: string;
  fx: FxQuote;
  officialModels: Array<{
    id: string;
    provider: string;
    model: string;
    family: ModelFamily;
    input_per_million: number | null;
    output_per_million: number | null;
    cache_read_per_million: number | null;
    cache_write_per_million: number | null;
    currency: Currency | null;
  }>;
  relays: Array<{
    id: string;
    station: string;
    model: string;
    family: ModelFamily;
    blended_ratio: number | null;
    ratio_basis: RatioBasis;
    upstream: UpstreamType;
    disclosure_score: number;
    missing: string[];
    availability_7d: number | null;
    sample_size_7d: number | null;
  }>;
}

export interface ChannelQuery {
  q?: string;
  platform?: ProductFamily[];
  delivery?: DeliveryType[];
  shopKinds: ShopKind[];
  includeOos: boolean;
  includeStale: boolean;
  compareKey?: string;
  groupId?: string;
  sort: "price" | "updated" | "name" | "warranty";
  page: number;
  pageSize: number;
}

export interface ListingQuery extends ChannelQuery {
  groupId?: string;
}

export interface OfficialPlanQuery {
  q?: string;
  product?: ProductFamily[];
  includeStale: boolean;
  sort: "price" | "name";
  page: number;
  pageSize: number;
}

export interface ModelQuery {
  q?: string;
  family?: ModelFamily[];
  page: number;
  pageSize: number;
}

export interface RelayQuoteQuery {
  q?: string;
  relayId?: string;
  family?: ModelFamily[];
  upstream?: UpstreamType[];
  includeStale: boolean;
  sort: "tier" | "blended" | "availability" | "disclosure" | "updated";
  page: number;
  pageSize: number;
}

export type SignalModuleHint =
  | "channels"
  | "official-prices"
  | "official-api"
  | "api-transit"
  | "unknown";

/** 论坛帖或评论。只作为研究线索，不能进入默认可买最低价，也不能写入官方价目。 */
export interface ForumPriceSignal {
  id: string;
  recordType: "topic" | "comment";
  sourceSite: string;
  sourceUrl: string;
  title: string;
  author?: string;
  category?: string;
  publishedAt?: string;
  collectedAt: string;
  excerpt?: string;
  moduleHint: SignalModuleHint;
  confidence: Confidence;
  extracted?: {
    priceCny?: number;
    currency?: Currency;
    shopName?: string;
    productText?: string;
    ratio?: number;
  };
  sample: false;
  provenance: Provenance;
}

export interface SignalQuery {
  q?: string;
  site?: string;
  page: number;
  pageSize: number;
}

export interface PriceDataSource {
  health(): Promise<SourceHealth>;
  getMeta(): Promise<MetaPayload>;
  getFx(): Promise<FxQuote>;
  listChannelGroups(query: ChannelQuery): Promise<Page<ChannelGroupSummary>>;
  listChannelListings(query: ListingQuery): Promise<Page<ChannelListing>>;
  listOfficialPlans(query: OfficialPlanQuery): Promise<Page<OfficialPlanSummary>>;
  listOfficialQuotes(planId: string): Promise<OfficialQuote[]>;
  listOfficialModels(query: ModelQuery): Promise<Page<OfficialModel>>;
  listCodingPlans(query: ModelQuery): Promise<Page<CodingPlan>>;
  listRelayStations(query: RelayQuoteQuery): Promise<Page<RelayStationSummary>>;
  listRelayQuotes(query: RelayQuoteQuery): Promise<Page<RelayQuote>>;
  listSignals(query: SignalQuery): Promise<Page<ForumPriceSignal>>;
  compare(product: string, research: boolean): Promise<CompareBoard>;
  getItems(ids: string[]): Promise<Comparable[]>;
  search(q: string): Promise<SearchHit[]>;
  submitReport(input: ReportInput): Promise<ListingReport>;
  exportSnapshot(): Promise<ExportSnapshot>;
}
