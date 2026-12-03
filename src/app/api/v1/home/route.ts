import { connection } from "next/server";

import { jsonData, jsonError, proxyIfRemote } from "@/lib/http";
import { getPriceDataSource } from "@/lib/mock-source";
import type { ChannelGroupSummary, ChannelListing, DeliveryType, Freshness, ProductFamily } from "@/lib/types";

export interface ReliableDeal {
  listingId: string;
  groupId: string;
  groupName: string;
  platform: ProductFamily;
  shopName: string;
  priceCny: number;
  deliveryType: DeliveryType;
  signals: string[];
  freshness: Freshness;
  purchaseUrl: string;
  productTitle: string;
}

export interface ShopSummary {
  name: string;
  displayName: string;
  host: string;
  groupCount: number;
  inStockCount: number;
  warrantyCount: number;
  minPriceCny: number;
  categories: string[];
  sampleUrl: string;
}

export interface HomeOverview {
  counts: {
    channelGroups: number;
    channelListings: number;
    officialPlans: number;
    officialModels: number;
    relayQuotes: number;
  };
  channelBuckets: {
    all: ChannelGroupSummary[];
    recharge: ChannelGroupSummary[];
    account: ChannelGroupSummary[];
    tools: ChannelGroupSummary[];
  };
  reliableDeals: ReliableDeal[];
  activeShops: ShopSummary[];
}

const MAIN_PRIORITY = [
  /chatgpt\s+plus.*(正价|代充)/i,
  /claude\s+pro.*代充/i,
  /gemini\s+pro.*(充值|开通|代充)/i,
  /grok\s+plus/i,
  /chatgpt\s+pro\s*100.*代充/i,
  /claude\s+max\s*5x.*代充/i,
  /cursor\s+账号/i,
  /kiro\s+pro/i,
  /chatgpt\s+go/i,
  /chatgpt\s+team/i,
  /google\s+ai\s+ultra/i,
];

function cleanShopDisplay(raw: string): string {
  const trimmed = raw
    .replace(/【[^】]{6,}】/g, "")
    .replace(/（[^）]{6,}）/g, "")
    .replace(/[-－|丨]\s*(将于|源头|欢迎|对接|诚招).*$/i, "")
    .replace(/\s*(欢迎企业|店铺保证金|对接[码ma]|放心下单).*$/i, "")
    .trim();
  const base = trimmed || raw.trim();
  return base.length > 16 ? `${base.slice(0, 16)}…` : base;
}

function shortGroupLabel(name: string): string {
  return name
    .replace(/正价代充|充值\/开通/g, "代充")
    .replace(/100刀档\s*/g, "5x ")
    .replace(/200刀档\s*/g, "20x ")
    .replace(/500刀档\s*/g, "50x ")
    .replace(/\s*\/\s*额度号/g, "")
    .trim();
}

const GLOBAL_NO_WARRANTY_RE =
  /无质保|无售后|不包售后|掉不补|只保首登|质保首登|质保一小时|质保1小时|首登质保|质保24小时|24小时质保|质保1天|质保一天/;
const NO_SUB_WARRANTY_RE = /掉订阅无质保|不保订阅|不质保订阅|掉订阅不补|不包掉订阅/;
const NO_BAN_WARRANTY_RE = /不保封号|不质保封号|封号不保|封号无质保|封号不补|秒封不保/;

function extractTrustSignals(listing: ChannelListing): string[] {
  const title = listing.productTitle;
  const signals: string[] = [];
  const hasGlobalNoWarranty = GLOBAL_NO_WARRANTY_RE.test(title);
  const hasNoSubWarranty = hasGlobalNoWarranty || NO_SUB_WARRANTY_RE.test(title);
  const hasNoBanWarranty = hasGlobalNoWarranty || NO_BAN_WARRANTY_RE.test(title);

  if (
    !hasNoBanWarranty &&
    (listing.warrantyScope === "ban" || /质保封号|封号包赔|封号质保|包封/.test(title))
  ) {
    signals.push("保封号");
  } else if (
    !hasNoSubWarranty &&
    (listing.warrantyScope === "subscription" ||
      /质保订阅|保订阅|质保掉订阅|掉订阅包赔|掉订阅包补|质保30天|30天质保|质保全程|全程质保|质保一个月|质保一月/.test(
        title,
      ))
  ) {
    signals.push("保订阅");
  } else if (
    !hasGlobalNoWarranty &&
    /(?<!无|不)质保(?!首登|一小时|1小时)|包售后|掉补|保售后/.test(title)
  ) {
    signals.push("有质保");
  }

  if (/正价代充|正规充值|官方直[充冲]|官方卡充|官方充值|本人账号|充.*自己/.test(title)) {
    signals.push("正价直充");
  }
  if (/开票|发票|带账单|带官方账单|苹果账单/.test(title)) {
    signals.push("可开票/账单");
  }
  if (/自动发[货卡]|24小时自助|自助充值|秒到/.test(title) && signals.length < 3) {
    signals.push("自动发货");
  }
  return signals.slice(0, 3);
}

function pickByRules(groups: ChannelGroupSummary[], filter: (g: ChannelGroupSummary) => boolean, limit = 8): ChannelGroupSummary[] {
  const pool = groups.filter((g) => g.lowest != null && filter(g));
  const picked: ChannelGroupSummary[] = [];
  const used = new Set<string>();

  for (const pattern of MAIN_PRIORITY) {
    const match = pool.find((g) => !used.has(g.id) && pattern.test(g.name));
    if (match) {
      picked.push(match);
      used.add(match.id);
    }
    if (picked.length >= limit) break;
  }

  for (const g of pool) {
    if (picked.length >= limit) break;
    if (used.has(g.id)) continue;
    if (/接码|普号|周边|kyc/i.test(g.name)) continue;
    picked.push(g);
    used.add(g.id);
  }

  for (const g of pool) {
    if (picked.length >= limit) break;
    if (used.has(g.id)) continue;
    picked.push(g);
    used.add(g.id);
  }
  return picked;
}

function pickReliableDeals(listings: ChannelListing[]): ReliableDeal[] {
  const candidates = listings
    .filter((item) => {
      if (item.stock !== "in_stock" || item.priceCny == null || item.priceCny < 5) return false;
      if (item.freshness === "stale") return false;
      if (item.shopKind === "self_hosted") return false;
      if (/接码|普号|周边|kyc|试用|资格|日抛/i.test(item.groupName)) return false;
      if (GLOBAL_NO_WARRANTY_RE.test(item.productTitle) || NO_SUB_WARRANTY_RE.test(item.productTitle)) return false;
      if (/日抛|体验号|成品号/.test(item.productTitle)) return false;
      if (item.deliveryType === "finished_account") return false;
      const signals = extractTrustSignals(item);
      return signals.some((s) => s !== "自动发货");
    })
    .sort((a, b) => (a.priceCny ?? Infinity) - (b.priceCny ?? Infinity));

  // Best 1 reliable deal per product group, prioritized by popular flagship groups
  const bestByGroup = new Map<string, { listing: ChannelListing; signals: string[]; score: number }>();
  for (const item of candidates) {
    const signals = extractTrustSignals(item);
    const hasWarranty = signals.some((s) => s === "保封号" || s === "保订阅" || s === "有质保");
    const score = (hasWarranty ? 10 : 0) + signals.length;
    const prev = bestByGroup.get(item.groupId);
    if (!prev || score > prev.score || (score === prev.score && (item.priceCny ?? Infinity) < (prev.listing.priceCny ?? Infinity))) {
      bestByGroup.set(item.groupId, { listing: item, signals, score });
    }
  }

  const allBest = [...bestByGroup.values()];
  const ordered: typeof allBest = [];
  const used = new Set<string>();

  for (const pattern of MAIN_PRIORITY) {
    const hit = allBest.find((entry) => !used.has(entry.listing.groupId) && pattern.test(entry.listing.groupName));
    if (hit) {
      ordered.push(hit);
      used.add(hit.listing.groupId);
    }
    if (ordered.length >= 8) break;
  }

  for (const entry of allBest.sort((a, b) => b.score - a.score || (a.listing.priceCny ?? 0) - (b.listing.priceCny ?? 0))) {
    if (ordered.length >= 8) break;
    if (used.has(entry.listing.groupId)) continue;
    ordered.push(entry);
    used.add(entry.listing.groupId);
  }

  return ordered.map(({ listing, signals }) => ({
    listingId: listing.id,
    groupId: listing.groupId,
    groupName: listing.groupName,
    platform: listing.platform,
    shopName: cleanShopDisplay(listing.shopName),
    priceCny: listing.priceCny ?? 0,
    deliveryType: listing.deliveryType,
    signals,
    freshness: listing.freshness,
    purchaseUrl: listing.purchaseUrl,
    productTitle: listing.productTitle,
  }));
}

function pickActiveShops(listings: ChannelListing[]): ShopSummary[] {
  const byShop = new Map<
    string,
    {
      name: string;
      host: string;
      groups: Set<string>;
      categories: string[];
      inStockCount: number;
      warrantyCount: number;
      minPriceCny: number;
      sampleUrl: string;
      mainGroupCount: number;
    }
  >();

  for (const item of listings) {
    if (item.stock !== "in_stock" || item.priceCny == null || item.priceCny <= 0) continue;
    if (item.shopKind === "self_hosted") continue;
    if (item.freshness === "stale") continue;

    let host = "";
    try {
      host = new URL(item.purchaseUrl).hostname.replace(/^www\./, "");
    } catch {
      host = "";
    }

    const entry = byShop.get(item.shopName) ?? {
      name: item.shopName,
      host,
      groups: new Set<string>(),
      categories: [],
      inStockCount: 0,
      warrantyCount: 0,
      minPriceCny: Infinity,
      sampleUrl: item.purchaseUrl,
      mainGroupCount: 0,
    };

    entry.inStockCount += 1;
    const isNoiseGroup = /接码|普号|周边|kyc/i.test(item.groupName);
    if (!entry.groups.has(item.groupId)) {
      entry.groups.add(item.groupId);
      if (!isNoiseGroup) {
        entry.mainGroupCount += 1;
        entry.categories.push(shortGroupLabel(item.groupName));
      }
    }
    if (!isNoiseGroup && item.priceCny < entry.minPriceCny) {
      entry.minPriceCny = item.priceCny;
      entry.sampleUrl = item.purchaseUrl;
    }
    const signals = extractTrustSignals(item);
    if (
      !GLOBAL_NO_WARRANTY_RE.test(item.productTitle) &&
      !NO_SUB_WARRANTY_RE.test(item.productTitle) &&
      signals.some((s) => s === "保封号" || s === "保订阅" || s === "有质保" || s === "正价直充")
    ) {
      entry.warrantyCount += 1;
    }

    byShop.set(item.shopName, entry);
  }

  return [...byShop.values()]
    .filter((s) => s.mainGroupCount > 0 && Number.isFinite(s.minPriceCny))
    .sort(
      (a, b) =>
        b.mainGroupCount - a.mainGroupCount ||
        b.warrantyCount - a.warrantyCount ||
        b.inStockCount - a.inStockCount ||
        a.minPriceCny - b.minPriceCny,
    )
    .slice(0, 8)
    .map((s) => ({
      name: s.name,
      displayName: cleanShopDisplay(s.name),
      host: s.host,
      groupCount: s.groups.size,
      inStockCount: s.inStockCount,
      warrantyCount: s.warrantyCount,
      minPriceCny: s.minPriceCny,
      categories: s.categories.slice(0, 3),
      sampleUrl: s.sampleUrl,
    }));
}

export async function GET(request: Request) {
  await connection();
  try {
    const proxied = await proxyIfRemote(request);
    if (proxied) return proxied;
    const source = getPriceDataSource();
    const [meta, channelsPage, listingsPage1, listingsPage2, listingsPage3] = await Promise.all([
      source.getMeta(),
      source.listChannelGroups({
        shopKinds: ["platform"],
        includeOos: false,
        includeStale: false,
        sort: "price",
        page: 1,
        pageSize: 100,
      }),
      source.listChannelListings({
        shopKinds: ["platform"],
        includeOos: false,
        includeStale: false,
        sort: "price",
        page: 1,
        pageSize: 100,
      }),
      source.listChannelListings({
        shopKinds: ["platform"],
        includeOos: false,
        includeStale: false,
        sort: "price",
        page: 2,
        pageSize: 100,
      }),
      source.listChannelListings({
        shopKinds: ["platform"],
        includeOos: false,
        includeStale: false,
        sort: "price",
        page: 3,
        pageSize: 100,
      }),
    ]);

    const groups = channelsPage.items;
    const allListings = [...listingsPage1.items, ...listingsPage2.items, ...listingsPage3.items];

    const payload: HomeOverview = {
      counts: {
        channelGroups: meta.counts.channelGroups,
        channelListings: meta.counts.channelListings,
        officialPlans: meta.counts.officialPlans,
        officialModels: meta.counts.officialModels,
        relayQuotes: meta.counts.relayQuotes,
      },
      channelBuckets: {
        all: pickByRules(groups, () => true, 8),
        recharge: pickByRules(groups, (g) => /代充|充值|开通|go|team|plus/i.test(g.name) && !/成品号|试用|普号|接码/i.test(g.name), 8),
        account: pickByRules(groups, (g) => /成品号|试用|体验/i.test(g.name), 8),
        tools: pickByRules(groups, (g) => /cursor|kiro|perplexity|suno|muse|dreamina|grok|codex/i.test(g.name) && !/接码/i.test(g.name), 8),
      },
      reliableDeals: pickReliableDeals(allListings),
      activeShops: pickActiveShops(allListings),
    };

    return jsonData(payload, meta.sample, meta.source.id);
  } catch (error) {
    return jsonError(error);
  }
}
