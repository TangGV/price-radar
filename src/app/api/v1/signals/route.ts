import { connection } from "next/server";

import { jsonError, jsonModule, proxyIfRemote } from "@/lib/http";
import { signalQuery } from "@/lib/queries";
import { getPriceDataSource } from "@/lib/source";

export async function GET(request: Request) {
  await connection();
  try {
    const proxied = await proxyIfRemote(request);
    if (proxied) return proxied;
    const source = getPriceDataSource();
    const page = await source.listSignals(signalQuery(new URL(request.url)));
    return jsonModule(source, page, false);
  } catch (error) {
    return jsonError(error);
  }
}
