import { connection } from "next/server";

import { jsonError, jsonModule, proxyIfRemote } from "@/lib/http";
import { getPriceDataSource } from "@/lib/source";

export async function GET(request: Request) {
  await connection();
  try {
    const proxied = await proxyIfRemote(request);
    if (proxied) return proxied;
    const source = getPriceDataSource();
    const snapshot = await source.exportSnapshot();
    return jsonModule(source, snapshot, snapshot.sample);
  } catch (error) {
    return jsonError(error);
  }
}
