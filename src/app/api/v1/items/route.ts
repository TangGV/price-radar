import { connection } from "next/server";

import { jsonError, jsonModule, proxyIfRemote } from "@/lib/http";
import { getPriceDataSource } from "@/lib/source";

export async function GET(request: Request) {
  await connection();
  try {
    const proxied = await proxyIfRemote(request);
    if (proxied) return proxied;
    const source = getPriceDataSource();
    const ids = (new URL(request.url).searchParams.get("ids") ?? "").split(",").map((item) => item.trim()).filter(Boolean);
    const meta = await source.getMeta();
    return jsonModule(source, { items: await source.getItems(ids) }, meta.sample);
  } catch (error) {
    return jsonError(error);
  }
}
