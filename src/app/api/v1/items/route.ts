import { connection } from "next/server";

import { jsonData, jsonError, proxyIfRemote } from "@/lib/http";
import { getPriceDataSource } from "@/lib/mock-source";

export async function GET(request: Request) {
  await connection();
  try {
    const proxied = await proxyIfRemote(request);
    if (proxied) return proxied;
    const ids = (new URL(request.url).searchParams.get("ids") ?? "").split(",").map((item) => item.trim()).filter(Boolean);
    return jsonData({ items: await getPriceDataSource().getItems(ids) });
  } catch (error) {
    return jsonError(error);
  }
}
