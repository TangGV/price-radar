import { connection } from "next/server";

import { jsonData, jsonError, proxyIfRemote } from "@/lib/http";
import { getPriceDataSource } from "@/lib/mock-source";

export async function GET(request: Request) {
  await connection();
  try {
    const proxied = await proxyIfRemote(request);
    if (proxied) return proxied;
    const ids = (new URL(request.url).searchParams.get("ids") ?? "").split(",").map((item) => item.trim()).filter(Boolean);
    const source = getPriceDataSource();
    const items = await source.getItems(ids);
    const health = await source.health();
    const sample = items.length ? items.some((item) => item.sample) : await source.responseSample("meta");
    return jsonData({ items }, sample, health.id);
  } catch (error) {
    return jsonError(error);
  }
}
