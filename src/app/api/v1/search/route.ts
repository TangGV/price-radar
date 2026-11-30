import { connection } from "next/server";

import { ApiError, jsonData, jsonError, proxyIfRemote } from "@/lib/http";
import { getPriceDataSource } from "@/lib/mock-source";

export async function GET(request: Request) {
  await connection();
  try {
    const proxied = await proxyIfRemote(request);
    if (proxied) return proxied;
    const url = new URL(request.url);
    const q = url.searchParams.get("q") ?? "";
    if (q.trim().length < 1) throw new ApiError(400, "BAD_REQUEST", "请输入要搜索的词。");
    return jsonData({ items: await getPriceDataSource().search(q) });
  } catch (error) {
    return jsonError(error);
  }
}
