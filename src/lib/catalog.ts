import fs from "node:fs";
import path from "node:path";

import { blendedRatio, disclosureOf, freshnessOf, materializeTime, qualityTier } from "./pricing";
import {
  FIXTURE_PROVENANCE,
  type ChannelGroup,
  ChannelListing,
  CodingPlan,
  DeliveryType,
  FxQuote,
  ModelFamily,
  OfficialModel,
  OfficialPlan,
  OfficialQuote,
  PayBarrier,
  RelayQuote,
  RelayStation,
  ShopKind,
  StockStatus,
  StoreChannel,
  TokenRate,
  UpstreamType,
  WarrantyScope,
} from "./types";

interface RawListing {
  id: string;
  groupId: string;
  shopName: string;
  platformName: string;
  shopKind: ShopKind;
  productTitle: string;
  priceCny: number | null;
  stock: StockStatus;
  ageHours: number | null;
  purchaseUrl: string;
  deliveryType: DeliveryType;
  warrantyKeywords: string[];
  warrantyScope: WarrantyScope;
  warrantyDays: number | null;
}

interface RawOfficialQuote {
  id: string;
  planId: string;
  regionCode: string;
  regionName: string;
  channel: StoreChannel;
  localAmount: number;
  localCurrency: string;
  usdAmount: number | null;
  barriers: PayBarrier[];
  ageHours: number | null;
  sourceUrl: string;
  eligible: boolean;
  note: string;
}

interface RawModel {
  id: string;
  vendor: string;
  family: ModelFamily;
  model: string;
  inputPerMTok: TokenRate | null;
  outputPerMTok: TokenRate | null;
  cacheReadPerMTok: TokenRate | null;
  cacheWritePerMTok: TokenRate | null;
  cacheDisclosed: boolean;
  ageHours: number | null;
  sourceUrl: string;
  notes: string;
}

interface RawCodingPlan {
  id: string;
  vendor: string;
  name: string;
  kind: "web_subscription" | "coding_plan";
  monthlyFee: { amount: number; currency: "CNY" | "USD" } | null;
  quotas: { window5h: string | null; week: string | null; month: string | null };
  models: string[];
  limits: string;
  ageHours: number | null;
  sourceUrl: string;
}

interface RawStation {
  id: string;
  name: string;
  software: string;
  url: string | null;
  minTopupCny: number | null;
  refundPolicy: string | null;
  balanceExpiry: string | null;
}

interface RawRelayQuote {
  id: string;
  relayId: string;
  groupName: string;
  modelFamily: ModelFamily;
  modelName: string;
  topupRatio: number | null;
  modelRatio: number | null;
  ratioBasis: "official_usd" | "official_cny";
  cacheReadRatio: number | null;
  cacheWriteRatio: number | null;
  cacheDisclosed: boolean;
  upstream: UpstreamType;
  availability7d: number | null;
  sampleSize7d: number | null;
  ageHours: number | null;
  checkedAgeHours: number | null;
}

export interface FixtureBundle {
  sourceName: string;
  note: string;
  compareProducts: Array<{ key: string; label: string; vendor: string }>;
  fx: FxQuote;
  groups: ChannelGroup[];
  listings: RawListing[];
  plans: Array<Omit<OfficialPlan, "sample">>;
  officialQuotes: RawOfficialQuote[];
  models: RawModel[];
  codingPlans: RawCodingPlan[];
  stations: RawStation[];
  relayQuotes: RawRelayQuote[];
}

let bundleCache: FixtureBundle | null = null;

function readJson<T>(name: string): T {
  const file = path.join(process.cwd(), "data", "fixtures", name);
  return JSON.parse(fs.readFileSync(file, "utf8")) as T;
}

export function fixtures(): FixtureBundle {
  if (bundleCache) return bundleCache;
  const meta = readJson<{ sourceName: string; note: string; compareProducts: FixtureBundle["compareProducts"] }>("meta.json");
  const channels = readJson<{ groups: ChannelGroup[]; listings: RawListing[] }>("channels.json");
  const official = readJson<{ plans: FixtureBundle["plans"]; quotes: RawOfficialQuote[] }>("official-prices.json");
  const api = readJson<{ models: RawModel[]; plans: RawCodingPlan[] }>("official-api.json");
  const relays = readJson<{ stations: RawStation[]; quotes: RawRelayQuote[] }>("relays.json");
  bundleCache = {
    ...meta,
    fx: readJson<FxQuote>("fx.json"),
    groups: channels.groups,
    listings: channels.listings,
    plans: official.plans,
    officialQuotes: official.quotes,
    models: api.models,
    codingPlans: api.plans,
    stations: relays.stations,
    relayQuotes: relays.quotes,
  };
  return bundleCache;
}

export function freshnessPolicy() {
  const fresh = Number(process.env.PRICE_FRESH_HOURS ?? 12);
  const stale = Number(process.env.PRICE_STALE_HOURS ?? 48);
  return {
    freshWithinHours: Number.isFinite(fresh) && fresh > 0 ? fresh : 12,
    staleAfterHours: Number.isFinite(stale) && stale > 0 ? stale : 48,
  };
}

export function channelListings(now: Date): ChannelListing[] {
  const data = fixtures();
  const groups = new Map(data.groups.map((group) => [group.id, group]));
  return data.listings.map((raw) => {
    const group = groups.get(raw.groupId);
    if (!group) throw new Error(`未知商品组 ${raw.groupId}`);
    const updatedAt = materializeTime(raw.ageHours, now);
    return {
      ...raw,
      groupName: group.name,
      compareKey: group.compareKey,
      platform: group.platform,
      updatedAt,
      freshness: freshnessOf(updatedAt, now, freshnessPolicy()),
      sample: true,
      provenance: FIXTURE_PROVENANCE,
    };
  });
}

export function regionQuotes(now: Date): OfficialQuote[] {
  return fixtures().officialQuotes.map((raw) => {
    const updatedAt = materializeTime(raw.ageHours, now);
    return { ...raw, updatedAt, freshness: freshnessOf(updatedAt, now, freshnessPolicy()), sample: true, provenance: FIXTURE_PROVENANCE };
  });
}

export function officialPlanRows(): OfficialPlan[] {
  return fixtures().plans.map((plan) => ({ ...plan, sample: true, provenance: FIXTURE_PROVENANCE }));
}

export function officialModels(now: Date): OfficialModel[] {
  return fixtures().models.map((raw) => {
    const updatedAt = materializeTime(raw.ageHours, now);
    return { ...raw, updatedAt, freshness: freshnessOf(updatedAt, now, freshnessPolicy()), sample: true, provenance: FIXTURE_PROVENANCE };
  });
}

export function codingPlanRows(now: Date): CodingPlan[] {
  return fixtures().codingPlans.map((raw) => {
    const updatedAt = materializeTime(raw.ageHours, now);
    return {
      ...raw,
      updatedAt,
      freshness: freshnessOf(updatedAt, now, freshnessPolicy()),
      notApiTokens: true as const,
      sample: true,
      provenance: FIXTURE_PROVENANCE,
    };
  });
}

export function stationRows(): RelayStation[] {
  return fixtures().stations.map((station) => ({ ...station, sample: true, provenance: FIXTURE_PROVENANCE }));
}

export function relayQuoteRows(now: Date): RelayQuote[] {
  const data = fixtures();
  const stationMap = new Map(data.stations.map((station) => [station.id, station]));
  return data.relayQuotes.map((raw) => {
    const station = stationMap.get(raw.relayId);
    if (!station) throw new Error(`未知中转站 ${raw.relayId}`);
    const updatedAt = materializeTime(raw.ageHours, now);
    const checkedAt = materializeTime(raw.checkedAgeHours, now);
    const freshness = freshnessOf(updatedAt, now, freshnessPolicy());
    const disclosure = disclosureOf({
      topupRatio: raw.topupRatio,
      modelRatio: raw.modelRatio,
      upstream: raw.upstream,
      availability7d: raw.availability7d,
      sampleSize7d: raw.sampleSize7d,
      cacheDisclosed: raw.cacheDisclosed,
      refundPolicy: station.refundPolicy,
      url: station.url,
    });
    return {
      id: raw.id,
      relayId: raw.relayId,
      stationName: station.name,
      groupName: raw.groupName,
      modelFamily: raw.modelFamily,
      modelName: raw.modelName,
      topupRatio: raw.topupRatio,
      modelRatio: raw.modelRatio,
      blendedRatio: blendedRatio(raw.topupRatio, raw.modelRatio),
      ratioBasis: raw.ratioBasis,
      cacheReadRatio: raw.cacheReadRatio,
      cacheWriteRatio: raw.cacheWriteRatio,
      cacheDisclosed: raw.cacheDisclosed,
      upstream: raw.upstream,
      availability7d: raw.availability7d,
      sampleSize7d: raw.sampleSize7d,
      updatedAt,
      checkedAt,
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
      sample: true,
      provenance: FIXTURE_PROVENANCE,
    };
  });
}
