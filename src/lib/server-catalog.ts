import { channelQuery, listingQuery, modelQuery, officialQuery, relayQuery } from "./queries";
import { getPriceDataSource } from "./mock-source";
import type {
  ChannelGroupSummary,
  ChannelListing,
  CodingPlan,
  Comparable,
  CompareBoard,
  MetaPayload,
  OfficialModel,
  OfficialPlanSummary,
  OfficialQuote,
  Page,
  RelayQuote,
  RelayStationSummary,
} from "./types";

/**
 * Server-rendered catalog payloads. Pages await these so the first HTML response already
 * contains rows. Without this the page is only a PPR shell and browsers that never finish
 * the postponed RSC stream stay on the loading placeholder forever.
 */

function url(params: Record<string, string>): URL {
  const search = new URLSearchParams(params);
  return new URL(`http://internal.local/?${search.toString()}`);
}

export async function loadMeta(): Promise<MetaPayload> {
  return getPriceDataSource().getMeta();
}

export async function loadChannelGroups(extra: Record<string, string> = {}): Promise<Page<ChannelGroupSummary>> {
  return getPriceDataSource().listChannelGroups(channelQuery(url({ pageSize: "50", ...extra })));
}

export async function loadChannelListings(groupId: string): Promise<Page<ChannelListing>> {
  return getPriceDataSource().listChannelListings(
    listingQuery(url({ view: "listings", groupId, includeOos: "1", includeStale: "1", shopKind: "platform,self_hosted", pageSize: "100" })),
  );
}

export async function loadCompareBoard(product: string): Promise<CompareBoard> {
  return getPriceDataSource().compare(product, false);
}

export async function loadOfficialModels(extra: Record<string, string> = {}): Promise<Page<OfficialModel>> {
  return getPriceDataSource().listOfficialModels(modelQuery(url({ pageSize: "50", ...extra })));
}

export async function loadCodingPlans(): Promise<Page<CodingPlan>> {
  return getPriceDataSource().listCodingPlans(modelQuery(url({ pageSize: "50" })));
}

export async function loadOfficialPlans(): Promise<Page<OfficialPlanSummary>> {
  return getPriceDataSource().listOfficialPlans(officialQuery(url({ pageSize: "50" })));
}

export async function loadRelayQuotes(extra: Record<string, string> = {}): Promise<Page<RelayQuote>> {
  return getPriceDataSource().listRelayQuotes(relayQuery(url({ pageSize: "50", includeStale: "1", ...extra })));
}

export async function loadRelayStations(extra: Record<string, string> = {}): Promise<Page<RelayStationSummary>> {
  return getPriceDataSource().listRelayStations(relayQuery(url({ pageSize: "50", includeStale: "1", view: "stations", ...extra })));
}

export async function loadRelayStation(relayId: string): Promise<Page<RelayStationSummary>> {
  return getPriceDataSource().listRelayStations(relayQuery(url({ view: "stations", relayId, includeStale: "1", pageSize: "5" })));
}

export async function loadRelayQuotesFor(relayId: string): Promise<Page<RelayQuote>> {
  return getPriceDataSource().listRelayQuotes(relayQuery(url({ relayId, includeStale: "1", pageSize: "100" })));
}

export async function loadOfficialQuotes(planId: string): Promise<OfficialQuote[]> {
  return getPriceDataSource().listOfficialQuotes(planId);
}

export async function loadItems(ids: string[]): Promise<Comparable[]> {
  return getPriceDataSource().getItems(ids.slice(0, 3));
}
