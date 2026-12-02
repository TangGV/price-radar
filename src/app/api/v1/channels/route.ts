import { connection } from "next/server";

import { jsonError, jsonFromSource, proxyIfRemote } from "@/lib/http";
import { getPriceDataSource } from "@/lib/mock-source";
import { channelQuery, listingQuery } from "@/lib/queries";

export async function GET(request: Request) {
  await connection();
  try {
    const proxied = await proxyIfRemote(request);
    if (proxied) return proxied;
    const url = new URL(request.url);
    const source = getPriceDataSource();
    const view = url.searchParams.get("view") ?? "groups";
    const data = view === "listings" ? await source.listChannelListings(listingQuery(url)) : await source.listChannelGroups(channelQuery(url));
    return jsonFromSource(source, "channels", data);
  } catch (error) {
    return jsonError(error);
  }
}
