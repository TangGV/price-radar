import type { ChannelGroup, ChannelListing, DeliveryType, ProductFamily, StockStatus } from "@/lib/types";

import { collectedProvenance, shortId } from "./common";

export interface PriceAiOffer {
  id: string;
  source_name: string;
  source_store_name?: string | null;
  title: string;
  price: number;
  currency: string;
  status: string;
  url: string;
  captured_at?: string | null;
  last_seen_at?: string | null;
  freshness_status?: string | null;
}

export interface PriceAiProduct {
  id: string;
  slug: string;
  name: string;
  platform: string;
  product_type: string;
  spec?: string;
  summary?: string;
  lowest_price?: number | null;
  latest_seen_at?: string | null;
  snapshot_generated_at?: string;
  top_offers?: PriceAiOffer[];
}

export interface PriceAiSnapshot {
  schema_version?: string;
  snapshot_id: string;
  generated_at: string;
  published_at?: string;
  stale?: boolean;
  snapshot_url?: string;
  products: PriceAiProduct[];
}

const AI_PLATFORMS = new Set(["ChatGPT", "Claude", "Gemini", "Grok"]);

/** 平台字段不是四大模型、但仍属于 AI 账号 / 接码的商品。邮箱、礼品卡、虚拟卡、社媒不在这里。 */
const AI_PRODUCT_IDS = new Set([
  "cursor-account",
  "kiro-account",
  "kiro-pro-account",
  "windsurf-account",
  "perplexity-account",
  "suno-account",
  "muse-ai-account",
  "dreamina-account",
  "openai-phone-verification",
  "google-phone-verification",
  "claude-phone-verification",
  "cursor-phone-verification",
  "claude-kyc-verification",
]);

/**
 * 试用订阅不能和正价 Plus 共用对照键，否则几块钱的试用会赢过正价代充。
 * 成品号和代充可以共用对照键，和现有「任意渠道」口径一致。
 */
const COMPARE_KEYS: Record<string, string> = {
  "chatgpt-plus-recharge": "chatgpt-plus",
  "claude-pro-month": "claude-pro",
  "claude-pro-month-account": "claude-pro",
  "gemini-pro-recharge": "gemini-pro",
  "gemini-pro-year": "gemini-pro",
  "super-grok-lite": "grok-plus",
};

export function isAiCardProduct(product: Pick<PriceAiProduct, "id" | "platform" | "name">): boolean {
  if (AI_PLATFORMS.has(product.platform)) return true;
  return AI_PRODUCT_IDS.has(product.id);
}

export function mapPriceAiSnapshot(
  snapshot: PriceAiSnapshot,
  collectedAt: string,
): { groups: ChannelGroup[]; listings: ChannelListing[] } {
  const groups: ChannelGroup[] = [];
  const listings: ChannelListing[] = [];
  for (const product of snapshot.products ?? []) {
    if (!isAiCardProduct(product)) continue;
    const offers = (product.top_offers ?? []).filter(validOffer);
    if (offers.length === 0) continue;
    const groupId = `pai_${product.id}`;
    const platform = platformOf(product.platform, product.id);
    groups.push({
      id: groupId,
      compareKey: COMPARE_KEYS[product.id] ?? groupId,
      platform,
      name: product.name,
      subtitle: product.summary?.trim() || `${product.platform} · ${product.product_type}。卡网库存价，不是官方订阅标价。`,
      tags: [product.product_type, product.platform, product.spec].filter((tag): tag is string => Boolean(tag)),
    });
    for (const offer of offers) {
      const updatedAt = offer.captured_at || offer.last_seen_at || product.latest_seen_at || product.snapshot_generated_at || snapshot.generated_at;
      const lowStock = offer.status === "low_stock";
      listings.push({
        id: shortId("pai", product.id, offer.id),
        groupId,
        groupName: product.name,
        compareKey: COMPARE_KEYS[product.id] ?? groupId,
        platform,
        shopName: offer.source_store_name?.trim() || offer.source_name,
        platformName: offer.source_name,
        shopKind: "platform",
        productTitle: lowStock ? `${offer.title}（低库存）` : offer.title,
        priceCny: offer.price,
        stock: stockOf(offer.status),
        updatedAt,
        purchaseUrl: offer.url,
        deliveryType: deliveryOf(product.product_type, product.name),
        warrantyKeywords: lowStock ? ["低库存"] : [],
        warrantyScope: "undisclosed",
        warrantyDays: null,
        freshness: "unknown",
        sample: false,
        provenance: collectedProvenance({
          sourceSite: "priceai.cc",
          sourceUrl: snapshot.snapshot_url ?? `https://data.priceai.cc/v1/snapshots/${snapshot.snapshot_id}.json`,
          observedAt: updatedAt,
          collectedAt,
          confidence: "medium",
          note: snapshot.stale
            ? "卡网库存价，不是官方订阅月费。feed 自身标记为 stale。"
            : "卡网库存价，不是官方订阅月费。付款前回到货源确认库存和售后。",
        }),
      });
    }
  }
  return { groups, listings };
}

function validOffer(offer: PriceAiOffer): boolean {
  if (!offer?.id || !offer.url || !offer.source_name) return false;
  if (offer.currency !== "CNY") return false;
  if (typeof offer.price !== "number" || !Number.isFinite(offer.price) || offer.price <= 0) return false;
  let host = "";
  try {
    const url = new URL(offer.url);
    if (url.protocol !== "https:" && url.protocol !== "http:") return false;
    host = url.hostname;
  } catch {
    return false;
  }
  if (host === "example.com" || host.endsWith(".example.com")) return false;
  return true;
}

function platformOf(platform: string, id: string): ProductFamily {
  if (platform === "ChatGPT") return "chatgpt";
  if (platform === "Claude") return "claude";
  if (platform === "Gemini") return "gemini";
  if (platform === "Grok") return "grok";
  if (id.startsWith("kiro")) return "kiro";
  return "other";
}

function deliveryOf(productType: string, name: string): DeliveryType {
  if (name.includes("席位")) return "seat";
  if (productType.includes("成品")) return "finished_account";
  if (productType.includes("订阅") || productType.includes("会员")) return "recharge";
  if (productType.includes("账号")) return "finished_account";
  return "other";
}

function stockOf(status: string): StockStatus {
  if (status === "in_stock" || status === "low_stock" || status === "available") return "in_stock";
  if (status === "out_of_stock") return "out_of_stock";
  return "unknown";
}
