import { connection } from "next/server";

import { jsonData, jsonError, proxyIfRemote } from "@/lib/http";
import { getPriceDataSource } from "@/lib/mock-source";
import { modelQuery } from "@/lib/queries";

export async function GET(request: Request) {
  await connection();
  try {
    const proxied = await proxyIfRemote(request);
    if (proxied) return proxied;
    const url = new URL(request.url);
    const source = getPriceDataSource();
    const query = modelQuery(url);
    if (url.searchParams.get("view") === "plans") return jsonData(await source.listCodingPlans(query));
    return jsonData(await source.listOfficialModels(query));
  } catch (error) {
    return jsonError(error);
  }
}
