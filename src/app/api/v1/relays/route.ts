import { connection } from "next/server";

import { jsonError, jsonFromSource, proxyIfRemote } from "@/lib/http";
import { getPriceDataSource } from "@/lib/mock-source";
import { relayQuery } from "@/lib/queries";

export async function GET(request: Request) {
  await connection();
  try {
    const proxied = await proxyIfRemote(request);
    if (proxied) return proxied;
    const url = new URL(request.url);
    const source = getPriceDataSource();
    const query = relayQuery(url);
    if (url.searchParams.get("view") === "stations") return jsonFromSource(source, "relays", await source.listRelayStations(query));
    return jsonFromSource(source, "relays", await source.listRelayQuotes(query));
  } catch (error) {
    return jsonError(error);
  }
}
