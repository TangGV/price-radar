import type {
  ChannelListing,
  DeliveryType,
  ExcludedCheaper,
  Freshness,
  FreshnessPolicy,
  OfficialQuote,
  QualityTier,
  QuoteRef,
  ShopKind,
  TokenRate,
  UpstreamType,
  WarrantyScope,
} from "./types";

export const DEFAULT_POLICY: FreshnessPolicy = {
  freshWithinHours: 12,
  staleAfterHours: 48,
};

const SUBSTANTIVE_WARRANTY: WarrantyScope[] = ["subscription", "ban"];
const RELIABLE_DELIVERY: DeliveryType[] = ["recharge", "cdk"];

export function hoursBetween(updatedAt: string | null, now: Date): number | null {
  if (!updatedAt) return null;
  const t = Date.parse(updatedAt);
  if (Number.isNaN(t)) return null;
  return (now.getTime() - t) / 3_600_000;
}

export function freshnessOf(
  updatedAt: string | null,
  now: Date,
  policy: FreshnessPolicy = DEFAULT_POLICY,
): Freshness {
  const hours = hoursBetween(updatedAt, now);
  if (hours == null) return "unknown";
  if (hours < 0) return "fresh";
  if (hours < policy.freshWithinHours) return "fresh";
  if (hours < policy.staleAfterHours) return "aging";
  return "stale";
}

export function materializeTime(ageHours: number | null | undefined, now: Date): string | null {
  if (ageHours == null) return null;
  return new Date(now.getTime() - ageHours * 3_600_000).toISOString();
}

export interface ListingFilter {
  shopKinds: ShopKind[];
  includeOos: boolean;
  includeStale: boolean;
  deliveryTypes?: DeliveryType[] | null;
  warranty?: "any" | "substantive";
}

export function listingBlockers(listing: ChannelListing, filter: ListingFilter): string[] {
  const reasons: string[] = [];
  if (!filter.shopKinds.includes(listing.shopKind)) {
    reasons.push(listing.shopKind === "self_hosted" ? "自建站默认不纳入" : "店铺类型未纳入");
  }
  if (listing.priceCny == null) reasons.push("没有价格");
  if (listing.stock !== "in_stock") {
    if (!filter.includeOos) reasons.push(listing.stock === "out_of_stock" ? "缺货" : "库存未知");
  }
  if (listing.freshness === "stale" || listing.freshness === "unknown") {
    if (!filter.includeStale) {
      reasons.push(listing.freshness === "stale" ? "过期，不要当成可买价" : "没有更新时间");
    }
  }
  if (filter.deliveryTypes && !filter.deliveryTypes.includes(listing.deliveryType)) {
    reasons.push("交付类型不符合这一列");
  }
  if (filter.warranty === "substantive" && !SUBSTANTIVE_WARRANTY.includes(listing.warrantyScope)) {
    reasons.push("质保不是掉订阅或封号");
  }
  return reasons;
}

export function pickLowest(
  listings: ChannelListing[],
  filter: ListingFilter,
): { winner: ChannelListing | null; excluded: ExcludedCheaper[] } {
  const ranked = listings
    .filter((item) => item.priceCny != null)
    .slice()
    .sort((a, b) => a.priceCny! - b.priceCny! || a.id.localeCompare(b.id));

  let winner: ChannelListing | null = null;
  for (const item of ranked) {
    if (listingBlockers(item, filter).length === 0) {
      winner = item;
      break;
    }
  }

  const excluded: ExcludedCheaper[] = [];
  for (const item of ranked) {
    if (winner && item.id === winner.id) continue;
    if (item.priceCny == null) continue;
    if (winner?.priceCny != null && item.priceCny >= winner.priceCny) continue;
    const reasons = listingBlockers(item, filter);
    if (reasons.length === 0) continue;
    excluded.push({ listingId: item.id, priceCny: item.priceCny, reasons });
  }
  return { winner, excluded };
}

export function toQuoteRef(listing: ChannelListing): QuoteRef {
  return {
    listingId: listing.id,
    priceCny: listing.priceCny ?? 0,
    shopName: listing.shopName,
    productTitle: listing.productTitle,
    updatedAt: listing.updatedAt,
    freshness: listing.freshness,
    shopKind: listing.shopKind,
    deliveryType: listing.deliveryType,
    warrantyScope: listing.warrantyScope,
    stock: listing.stock,
  };
}

export function warrantyIsWeak(scope: WarrantyScope): boolean {
  return !SUBSTANTIVE_WARRANTY.includes(scope);
}

export const RELIABLE_FILTER: Pick<ListingFilter, "deliveryTypes" | "warranty" | "shopKinds"> = {
  shopKinds: ["platform"],
  deliveryTypes: RELIABLE_DELIVERY,
  warranty: "substantive",
};

export function blendedRatio(topup: number | null, model: number | null): number | null {
  if (topup == null || model == null) return null;
  if (!Number.isFinite(topup) || !Number.isFinite(model)) return null;
  return roundRatio(topup * model);
}

export function roundRatio(value: number): number {
  return Math.round(value * 10_000) / 10_000;
}

export function disclosureOf(input: {
  topupRatio: number | null;
  modelRatio: number | null;
  upstream: UpstreamType;
  availability7d: number | null;
  sampleSize7d: number | null;
  cacheDisclosed: boolean;
  refundPolicy: string | null;
  url: string | null;
}): { score: number; missing: string[] } {
  const checks: Array<[boolean, string]> = [
    [input.topupRatio != null, "充值倍率"],
    [input.modelRatio != null, "模型倍率"],
    [input.upstream !== "undisclosed", "上游类型"],
    [input.availability7d != null, "7日可用率"],
    [input.sampleSize7d != null, "样本量"],
    [input.cacheDisclosed, "缓存读写"],
    [Boolean(input.refundPolicy), "退款规则"],
    [Boolean(input.url), "原站链接"],
  ];
  const missing = checks.filter(([ok]) => !ok).map(([, label]) => label);
  const score = Math.round(((checks.length - missing.length) / checks.length) * 100);
  return { score, missing };
}

export function qualityTier(input: {
  freshness: Freshness;
  availability: number | null;
  sampleSize: number | null;
  upstream: UpstreamType;
  cacheDisclosed: boolean;
  disclosureScore: number;
}): QualityTier {
  if (input.freshness === "stale" || input.freshness === "unknown") return "stale";
  if (input.availability == null || input.sampleSize == null) return "unmonitored";
  if (input.sampleSize < 20) return "low_sample";
  const risky =
    input.upstream === "reverse" ||
    input.upstream === "kiro_or_ide" ||
    input.upstream === "undisclosed";
  if (
    !risky &&
    input.availability >= 0.95 &&
    input.cacheDisclosed &&
    input.disclosureScore >= 75
  ) {
    return "preferred";
  }
  if (input.availability >= 0.9 && input.disclosureScore >= 50) return "good";
  return "usable";
}

export const TIER_RANK: Record<QualityTier, number> = {
  preferred: 0,
  good: 1,
  usable: 2,
  low_sample: 3,
  unmonitored: 4,
  stale: 5,
};

export function convertAmount(
  amount: number,
  from: "CNY" | "USD",
  to: "CNY" | "USD",
  usdCny: number,
): number {
  if (from === to) return amount;
  if (from === "USD" && to === "CNY") return amount * usdCny;
  return amount / usdCny;
}

export function rateToCny(rate: TokenRate | null, usdCny: number): number | null {
  if (!rate) return null;
  return convertAmount(rate.amount, rate.currency, "CNY", usdCny);
}

export interface CostInput {
  inputTokens: number;
  outputTokens: number;
  calls: number;
  /** 0 到 1，输入 token 里按缓存读取计费的比例。 */
  cacheHitRate: number;
  officialInput: TokenRate | null;
  officialOutput: TokenRate | null;
  officialCacheRead: TokenRate | null;
  officialCacheWrite: TokenRate | null;
  cacheDisclosed: boolean;
  usdCny: number;
  relay?: {
    topupRatio: number | null;
    modelRatio: number | null;
    blendedRatio: number | null;
    cacheReadRatio: number | null;
    cacheWriteRatio: number | null;
    cacheDisclosed: boolean;
    ratioBasis: "official_usd" | "official_cny";
  } | null;
}

export interface CostEstimate {
  officialUsd: number | null;
  officialCny: number | null;
  relayCny: number | null;
  adjustedRelayCny: number | null;
  warnings: string[];
  formula: string;
}

function perMillion(tokens: number, rateCny: number): number {
  return (tokens / 1_000_000) * rateCny;
}

function roundMoney(value: number | null): number | null {
  if (value == null || Number.isNaN(value)) return null;
  return Math.round(value * 1_000_000) / 1_000_000;
}

export function estimateMonthlyCost(input: CostInput): CostEstimate {
  const warnings: string[] = [];
  const hit = Math.min(1, Math.max(0, input.cacheHitRate));
  const calls = Math.max(0, input.calls);
  const inputTokens = Math.max(0, input.inputTokens) * calls;
  const outputTokens = Math.max(0, input.outputTokens) * calls;
  const readTokens = inputTokens * hit;
  const missTokens = inputTokens - readTokens;

  if (!input.officialInput || !input.officialOutput) {
    return {
      officialUsd: null,
      officialCny: null,
      relayCny: null,
      adjustedRelayCny: null,
      warnings: ["官方输入或输出单价未披露，无法估算。"],
      formula: "缺少官方单价",
    };
  }

  const inputCny = rateToCny(input.officialInput, input.usdCny)!;
  const outputCny = rateToCny(input.officialOutput, input.usdCny)!;
  const readCny = rateToCny(input.officialCacheRead, input.usdCny);
  const writeCny = rateToCny(input.officialCacheWrite, input.usdCny);

  let inputCost = 0;
  if (!input.cacheDisclosed || hit === 0) {
    inputCost = perMillion(inputTokens, inputCny);
    if (hit > 0 && !input.cacheDisclosed) {
      warnings.push("缓存价格未披露，输入已全部按普通输入价估算。");
    }
  } else {
    const readPrice = readCny ?? inputCny;
    if (readCny == null) warnings.push("缓存读取价未披露，命中部分按普通输入价估算。");
    inputCost += perMillion(readTokens, readPrice);
    if (writeCny != null) {
      inputCost += perMillion(missTokens, writeCny);
    } else {
      inputCost += perMillion(missTokens, inputCny);
    }
  }
  const outputCost = perMillion(outputTokens, outputCny);
  const officialCny = inputCost + outputCost;
  const officialUsd = officialCny / input.usdCny;

  let relayCny: number | null = null;
  let adjustedRelayCny: number | null = null;
  let formula =
    "官方月费 =（缓存读取 × 缓存读取价 + 未命中输入 × 输入价或缓存写入价 + 输出 × 输出价）× 调用次数。单价按每百万 token。";

  if (input.relay) {
    const relay = input.relay;
    if (relay.blendedRatio == null) {
      warnings.push("充值倍率或模型倍率未披露，综合倍率无法计算，不能把模型倍率当成可比较的价格。");
    } else if (relay.ratioBasis === "official_cny") {
      relayCny = officialCny * relay.blendedRatio;
      formula += " 国产口径：中转月费 ≈ 官方人民币成本 × 综合倍率。";
    } else {
      relayCny = officialUsd * relay.blendedRatio;
      formula += " 海外口径：中转月费 ≈ 官方美元成本 × 综合倍率。综合倍率是花多少人民币买官方 1 美元用量。";
    }

    if (relay.cacheDisclosed && relay.modelRatio != null && relay.topupRatio != null) {
      const readFactor = relay.cacheReadRatio ?? relay.modelRatio;
      const writeFactor = relay.cacheWriteRatio ?? relay.modelRatio;
      if (relay.cacheReadRatio == null) warnings.push("缓存读取倍率未单列，修正估算回退到模型倍率。");
      const baseUsd =
        (readTokens / 1_000_000) * input.officialInput.amount * (input.officialInput.currency === "USD" ? 1 : 1 / input.usdCny) * readFactor +
        (missTokens / 1_000_000) * input.officialInput.amount * (input.officialInput.currency === "USD" ? 1 : 1 / input.usdCny) * writeFactor +
        (outputTokens / 1_000_000) * input.officialOutput.amount * (input.officialOutput.currency === "USD" ? 1 : 1 / input.usdCny) * relay.modelRatio;
      adjustedRelayCny = relay.ratioBasis === "official_cny" ? baseUsd * relay.topupRatio * input.usdCny : baseUsd * relay.topupRatio;
      formula += " 含缓存修正：各段先乘对应倍率，再乘充值倍率。";
    } else if (relay.blendedRatio != null) {
      warnings.push("该分组没有单独披露缓存倍率，月费只用综合倍率，不把缓存命中算成折扣。");
    }
  }

  return {
    officialUsd: roundMoney(officialUsd),
    officialCny: roundMoney(officialCny),
    relayCny: roundMoney(relayCny),
    adjustedRelayCny: roundMoney(adjustedRelayCny),
    warnings,
    formula,
  };
}

export function officialQuoteBlockers(quote: OfficialQuote, includeStale: boolean): string[] {
  const reasons: string[] = [];
  if (!quote.eligible) reasons.push("资格或未匹配促销，不参与最低价");
  if (quote.usdAmount == null) reasons.push("缺少可换算的美元金额");
  if ((quote.freshness === "stale" || quote.freshness === "unknown") && !includeStale) {
    reasons.push(quote.freshness === "stale" ? "过期，不要当成可买价" : "没有更新时间");
  }
  return reasons;
}

export function pickOfficialQuote(
  quotes: OfficialQuote[],
  includeStale: boolean,
): { winner: OfficialQuote | null; excluded: Array<{ quoteId: string; usdAmount: number; reasons: string[] }> } {
  const ranked = quotes
    .filter((quote) => quote.usdAmount != null)
    .slice()
    .sort((a, b) => a.usdAmount! - b.usdAmount! || a.id.localeCompare(b.id));
  let winner: OfficialQuote | null = null;
  for (const quote of ranked) {
    if (officialQuoteBlockers(quote, includeStale).length === 0) {
      winner = quote;
      break;
    }
  }
  const excluded: Array<{ quoteId: string; usdAmount: number; reasons: string[] }> = [];
  if (winner?.usdAmount != null) {
    for (const quote of ranked) {
      if (quote.id === winner.id || quote.usdAmount == null || quote.usdAmount >= winner.usdAmount) continue;
      const reasons = officialQuoteBlockers(quote, includeStale);
      if (reasons.length === 0) continue;
      excluded.push({ quoteId: quote.id, usdAmount: quote.usdAmount, reasons });
    }
  }
  return { winner, excluded };
}

export function paginate<T>(items: T[], page: number, pageSize: number): { items: T[]; total: number; page: number; pageSize: number } {
  const total = items.length;
  const safePage = Math.max(1, page);
  const safeSize = Math.min(100, Math.max(1, pageSize));
  const start = (safePage - 1) * safeSize;
  return { items: items.slice(start, start + safeSize), total, page: safePage, pageSize: safeSize };
}

export function includesText(haystack: string, needle: string): boolean {
  if (!needle) return true;
  return haystack.toLowerCase().includes(needle.trim().toLowerCase());
}
