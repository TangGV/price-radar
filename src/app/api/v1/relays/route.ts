import { connection } from "next/server";

import { jsonError, jsonModule, proxyIfRemote } from "@/lib/http";
import { relayQuery } from "@/lib/queries";
import { getPriceDataSource } from "@/lib/source";

export async function GET(request: Request) {
  await connection();
  try {
    const proxied = await proxyIfRemote(request);
    if (proxied) return proxied;
    const url = new URL(request.url);
    const source = getPriceDataSource();
    const meta = await source.getMeta();
    const query = relayQuery(url);
    const data = url.searchParams.get("view") === "stations" ? await source.listRelayStations(query) : await source.listRelayQuotes(query);
    return jsonModule(source, data, meta.modules.relays.sample);
  } catch (error) {
    return jsonError(error);
  }
}
