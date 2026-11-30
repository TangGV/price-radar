import { connection } from "next/server";

import { jsonError, jsonModule, proxyIfRemote } from "@/lib/http";
import { officialQuery } from "@/lib/queries";
import { getPriceDataSource } from "@/lib/source";

export async function GET(request: Request) {
  await connection();
  try {
    const proxied = await proxyIfRemote(request);
    if (proxied) return proxied;
    const url = new URL(request.url);
    const source = getPriceDataSource();
    const meta = await source.getMeta();
    const planId = url.searchParams.get("planId");
    if (url.searchParams.get("view") === "regions") {
      if (!planId) return jsonModule(source, { items: [], total: 0, page: 1, pageSize: 20 }, meta.modules.officialPrices.sample);
      const items = await source.listOfficialQuotes(planId);
      return jsonModule(source, { items, total: items.length, page: 1, pageSize: items.length || 20 }, meta.modules.officialPrices.sample);
    }
    return jsonModule(source, await source.listOfficialPlans(officialQuery(url)), meta.modules.officialPrices.sample);
  } catch (error) {
    return jsonError(error);
  }
}
