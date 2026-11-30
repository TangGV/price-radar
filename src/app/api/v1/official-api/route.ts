import { connection } from "next/server";

import { jsonError, jsonModule, proxyIfRemote } from "@/lib/http";
import { modelQuery } from "@/lib/queries";
import { getPriceDataSource } from "@/lib/source";

export async function GET(request: Request) {
  await connection();
  try {
    const proxied = await proxyIfRemote(request);
    if (proxied) return proxied;
    const url = new URL(request.url);
    const source = getPriceDataSource();
    const meta = await source.getMeta();
    const query = modelQuery(url);
    const data = url.searchParams.get("view") === "plans" ? await source.listCodingPlans(query) : await source.listOfficialModels(query);
    return jsonModule(source, data, meta.modules.officialApi.sample);
  } catch (error) {
    return jsonError(error);
  }
}
