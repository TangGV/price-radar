import { connection } from "next/server";

import { jsonError, jsonModule, proxyIfRemote } from "@/lib/http";
import { getPriceDataSource } from "@/lib/source";

export async function GET(request: Request) {
  await connection();
  try {
    const proxied = await proxyIfRemote(request);
    if (proxied) return proxied;
    const url = new URL(request.url);
    const product = url.searchParams.get("product") ?? "chatgpt-plus";
    const research = url.searchParams.get("research") === "1";
    const source = getPriceDataSource();
    if (url.searchParams.get("list") === "1") {
      const meta = await source.getMeta();
      return jsonModule(source, { products: meta.compareProducts }, meta.sample);
    }
    const board = await source.compare(product, research);
    return jsonModule(source, board, board.sample);
  } catch (error) {
    return jsonError(error);
  }
}
