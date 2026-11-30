import { connection } from "next/server";

import { ApiError, jsonData, jsonError, proxyIfRemote } from "@/lib/http";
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
      return jsonData({ products: meta.compareProducts });
    }
    return jsonData(await source.compare(product, research));
  } catch (error) {
    if (error instanceof ApiError) return jsonError(error);
    return jsonError(error);
  }
}
