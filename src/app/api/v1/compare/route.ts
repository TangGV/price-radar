import { connection } from "next/server";

import { ApiError, jsonData, jsonError, jsonFromSource, proxyIfRemote } from "@/lib/http";
import { getPriceDataSource } from "@/lib/mock-source";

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
      return jsonFromSource(source, "compare", { products: meta.compareProducts });
    }
    const board = await source.compare(product, research);
    const health = await source.health();
    return jsonData(board, board.sample, health.id);
  } catch (error) {
    if (error instanceof ApiError) return jsonError(error);
    return jsonError(error);
  }
}
