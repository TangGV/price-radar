import { connection } from "next/server";

import { ApiError, jsonError, jsonModule, proxyIfRemote } from "@/lib/http";
import { getPriceDataSource } from "@/lib/source";

export async function GET(request: Request) {
  await connection();
  try {
    const proxied = await proxyIfRemote(request);
    if (proxied) return proxied;
    const url = new URL(request.url);
    const q = url.searchParams.get("q") ?? "";
    if (q.trim().length < 1) throw new ApiError(400, "BAD_REQUEST", "请输入要搜索的词。");
    const source = getPriceDataSource();
    const meta = await source.getMeta();
    return jsonModule(source, { items: await source.search(q) }, meta.sample);
  } catch (error) {
    return jsonError(error);
  }
}
