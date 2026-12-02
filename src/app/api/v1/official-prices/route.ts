import { connection } from "next/server";

import { jsonError, jsonFromSource, proxyIfRemote } from "@/lib/http";
import { getPriceDataSource } from "@/lib/mock-source";
import { officialQuery } from "@/lib/queries";

export async function GET(request: Request) {
  await connection();
  try {
    const proxied = await proxyIfRemote(request);
    if (proxied) return proxied;
    const url = new URL(request.url);
    const source = getPriceDataSource();
    const planId = url.searchParams.get("planId");
    if (url.searchParams.get("view") === "regions") {
      if (!planId) return jsonFromSource(source, "official-prices", { items: [], total: 0, page: 1, pageSize: 20 });
      const items = await source.listOfficialQuotes(planId);
      return jsonFromSource(source, "official-prices", { items, total: items.length, page: 1, pageSize: items.length || 20 });
    }
    return jsonFromSource(source, "official-prices", await source.listOfficialPlans(officialQuery(url)));
  } catch (error) {
    return jsonError(error);
  }
}
