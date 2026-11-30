import { connection } from "next/server";

import { jsonError, jsonModule, proxyIfRemote } from "@/lib/http";
import { channelQuery, listingQuery } from "@/lib/queries";
import { getPriceDataSource } from "@/lib/source";

export async function GET(request: Request) {
  await connection();
  try {
    const proxied = await proxyIfRemote(request);
    if (proxied) return proxied;
    const url = new URL(request.url);
    const source = getPriceDataSource();
    const view = url.searchParams.get("view") ?? "groups";
    const data = view === "listings" ? await source.listChannelListings(listingQuery(url)) : await source.listChannelGroups(channelQuery(url));
    const meta = await source.getMeta();
    return jsonModule(source, data, meta.modules.channels.sample);
  } catch (error) {
    return jsonError(error);
  }
}
