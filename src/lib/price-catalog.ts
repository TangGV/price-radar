import {
  channelListings,
  codingPlanRows,
  fixtures,
  freshnessPolicy,
  officialModels,
  officialPlanRows,
  regionQuotes,
  relayQuoteRows,
  stationRows,
} from "./catalog";
import type { ValidatedImport } from "./import-catalog";
import { freshnessOf, qualityTier } from "./pricing";
import {
  FIXTURE_PROVENANCE,
  type ChannelGroup,
  type ChannelListing,
  type CodingPlan,
  type ForumPriceSignal,
  type FxQuote,
  type MetaPayload,
  type OfficialModel,
  type OfficialPlan,
  type OfficialQuote,
  type RelayQuote,
  type RelayStation,
} from "./types";

export interface PriceCatalog {
  id: string;
  mode: "fixture-clock" | "remote" | "file";
  sourceName: string;
  note: string;
  compareProducts: MetaPayload["compareProducts"];
  modules: MetaPayload["modules"];
  fx(): FxQuote;
  groups(): ChannelGroup[];
  listings(now: Date): ChannelListing[];
  plans(): OfficialPlan[];
  quotes(now: Date): OfficialQuote[];
  models(now: Date): OfficialModel[];
  codingPlans(now: Date): CodingPlan[];
  stations(): RelayStation[];
  relayQuotes(now: Date): RelayQuote[];
  signals(): ForumPriceSignal[];
  generatedAt: string | null;
}

const fixtureModules: MetaPayload["modules"] = {
  channels: { mode: "mock", sample: true },
  officialPrices: { mode: "mock", sample: true },
  officialApi: { mode: "mock", sample: true },
  relays: { mode: "mock", sample: true },
  signals: { mode: "none", count: 0 },
};

export const fixtureCatalog: PriceCatalog = {
  id: "mock",
  mode: "fixture-clock",
  get sourceName() {
    return fixtures().sourceName;
  },
  get note() {
    return fixtures().note;
  },
  get compareProducts() {
    return fixtures().compareProducts;
  },
  modules: fixtureModules,
  generatedAt: null,
  fx() {
    const quote = fixtures().fx;
    return { ...quote, provenance: quote.provenance ?? FIXTURE_PROVENANCE };
  },
  groups: () => fixtures().groups,
  listings: (now) => channelListings(now),
  plans: () => officialPlanRows(),
  quotes: (now) => regionQuotes(now),
  models: (now) => officialModels(now),
  codingPlans: (now) => codingPlanRows(now),
  stations: () => stationRows(),
  relayQuotes: (now) => relayQuoteRows(now),
  signals: () => [],
};

export function catalogFromImport(document: ValidatedImport): PriceCatalog {
  const base = fixtureCatalog;
  const channelsLive = document.channels != null;
  const officialLive = document.officialPrices != null;
  const apiLive = document.officialApi != null;
  const relaysLive = document.relays != null;
  const fx = document.fx;
  return {
    id: "file",
    mode: "file",
    sourceName: base.sourceName,
    note: base.note,
    compareProducts: base.compareProducts,
    generatedAt: document.generatedAt,
    modules: {
      channels: { mode: channelsLive ? "imported" : "mock", sample: !channelsLive },
      officialPrices: { mode: officialLive ? "imported" : "mock", sample: !officialLive },
      officialApi: { mode: apiLive ? "imported" : "mock", sample: !apiLive },
      relays: { mode: relaysLive ? "imported" : "mock", sample: !relaysLive },
      signals: {
        mode: document.signals.length > 0 ? "imported" : "none",
        count: document.signals.length,
      },
    },
    fx() {
      return fx ?? base.fx();
    },
    groups() {
      return channelsLive ? document.channels!.groups : base.groups();
    },
    listings(now) {
      return channelsLive ? document.channels!.listings.map((row) => refreshListing(row, now)) : base.listings(now);
    },
    plans() {
      return officialLive ? document.officialPrices!.plans : base.plans();
    },
    quotes(now) {
      return officialLive ? document.officialPrices!.quotes.map((row) => refreshQuote(row, now)) : base.quotes(now);
    },
    models(now) {
      return apiLive ? document.officialApi!.models.map((row) => refreshModel(row, now)) : base.models(now);
    },
    codingPlans(now) {
      return apiLive ? document.officialApi!.plans.map((row) => refreshCoding(row, now)) : base.codingPlans(now);
    },
    stations() {
      return relaysLive ? document.relays!.stations : base.stations();
    },
    relayQuotes(now) {
      return relaysLive ? document.relays!.quotes.map((row) => refreshRelay(row, now)) : base.relayQuotes(now);
    },
    signals() {
      return document.signals;
    },
  };
}

function refreshListing(row: ChannelListing, now: Date): ChannelListing {
  return { ...row, freshness: freshnessOf(row.updatedAt, now, freshnessPolicy()) };
}

function refreshQuote(row: OfficialQuote, now: Date): OfficialQuote {
  return { ...row, freshness: freshnessOf(row.updatedAt, now, freshnessPolicy()) };
}

function refreshModel(row: OfficialModel, now: Date): OfficialModel {
  return { ...row, freshness: freshnessOf(row.updatedAt, now, freshnessPolicy()) };
}

function refreshCoding(row: CodingPlan, now: Date): CodingPlan {
  return { ...row, freshness: freshnessOf(row.updatedAt, now, freshnessPolicy()) };
}

function refreshRelay(row: RelayQuote, now: Date): RelayQuote {
  const freshness = freshnessOf(row.updatedAt, now, freshnessPolicy());
  return {
    ...row,
    freshness,
    tier: qualityTier({
      freshness,
      availability: row.availability7d,
      sampleSize: row.sampleSize7d,
      upstream: row.upstream,
      cacheDisclosed: row.cacheDisclosed,
      disclosureScore: row.disclosureScore,
    }),
  };
}
