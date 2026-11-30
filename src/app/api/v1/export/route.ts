import { connection } from "next/server";

import { jsonData, jsonError, proxyIfRemote } from "@/lib/http";
import { getPriceDataSource } from "@/lib/mock-source";

export async function GET(request: Request) {
  await connection();
  try {
    const proxied = await proxyIfRemote(request);
    if (proxied) return proxied;
    const source = getPriceDataSource();
    const snapshot = await source.exportSnapshot();
    const health = await source.health();
    return jsonData(snapshot, snapshot.sample, health.id);
  } catch (error) {
    return jsonError(error);
  }
}
