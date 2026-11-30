import {
  boolParam,
  listParam,
  oneOf,
  pageParams,
} from "./http";
import type {
  ChannelQuery,
  DeliveryType,
  ListingQuery,
  ModelFamily,
  ModelQuery,
  OfficialPlanQuery,
  ProductFamily,
  RelayQuoteQuery,
  ShopKind,
  UpstreamType,
} from "./types";

const FAMILIES = ["chatgpt", "claude", "gemini", "grok", "kiro", "other"] as const;
const MODEL_FAMILIES = ["claude", "gpt", "gemini", "grok", "domestic", "other"] as const;
const QUOTE_KINDS = ["blended_ratio", "usd_credit", "cny_credit", "channel_usd_per_mtok"] as const;
const DELIVERIES = ["recharge", "finished_account", "cdk", "seat", "other"] as const;
const UPSTREAMS = ["official_relay", "cloud", "subscription_to_api", "kiro_or_ide", "reverse", "undisclosed"] as const;

function optionalKind(value: string | null) {
  if (value && (QUOTE_KINDS as readonly string[]).includes(value)) return value as (typeof QUOTE_KINDS)[number];
  return undefined;
}

function pick<T extends string>(values: string[], allowed: readonly T[]): T[] {
  return values.filter((value): value is T => (allowed as readonly string[]).includes(value));
}

export function channelQuery(url: URL): ChannelQuery {
  const shop = listParam(url, "shopKind");
  const shopKinds: ShopKind[] = shop.length ? pick(shop, ["platform", "self_hosted"] as const) : ["platform"];
  return {
    q: url.searchParams.get("q") ?? undefined,
    platform: pick(listParam(url, "platform"), FAMILIES),
    delivery: pick(listParam(url, "delivery"), DELIVERIES) as DeliveryType[],
    shopKinds: shopKinds.length ? shopKinds : ["platform"],
    includeOos: boolParam(url, "includeOos", false),
    includeStale: boolParam(url, "includeStale", false),
    compareKey: url.searchParams.get("compareKey") ?? undefined,
    groupId: url.searchParams.get("groupId") ?? undefined,
    sort: oneOf(url.searchParams.get("sort"), ["price", "updated", "name", "warranty"] as const, "price"),
    ...pageParams(url),
  };
}

export function listingQuery(url: URL): ListingQuery {
  return { ...channelQuery(url), groupId: url.searchParams.get("groupId") ?? undefined };
}

export function officialQuery(url: URL): OfficialPlanQuery {
  return {
    q: url.searchParams.get("q") ?? undefined,
    product: pick(listParam(url, "product"), FAMILIES) as ProductFamily[],
    includeStale: boolParam(url, "includeStale", false),
    sort: oneOf(url.searchParams.get("sort"), ["price", "name"] as const, "price"),
    ...pageParams(url),
  };
}

export function modelQuery(url: URL): ModelQuery {
  return {
    q: url.searchParams.get("q") ?? undefined,
    family: pick(listParam(url, "family"), MODEL_FAMILIES) as ModelFamily[],
    ...pageParams(url),
  };
}

export function relayQuery(url: URL): RelayQuoteQuery {
  return {
    q: url.searchParams.get("q") ?? undefined,
    relayId: url.searchParams.get("relayId") ?? undefined,
    family: pick(listParam(url, "family"), MODEL_FAMILIES) as ModelFamily[],
    upstream: pick(listParam(url, "upstream"), UPSTREAMS) as UpstreamType[],
    kind: optionalKind(url.searchParams.get("kind")),
    includeStale: boolParam(url, "includeStale", false),
    sort: oneOf(url.searchParams.get("sort"), ["tier", "blended", "availability", "disclosure", "updated"] as const, "tier"),
    ...pageParams(url),
  };
}
