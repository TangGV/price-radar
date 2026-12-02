import { connection } from "next/server";

import { jsonError, jsonFromSource, proxyIfRemote } from "@/lib/http";
import { getPriceDataSource } from "@/lib/mock-source";

export async function GET(request: Request) {
  await connection();
  try {
    const proxied = await proxyIfRemote(request);
    if (proxied) return proxied;
    const source = getPriceDataSource();
    return jsonFromSource(source, "fx", await source.getFx());
  } catch (error) {
    return jsonError(error);
  }
}
