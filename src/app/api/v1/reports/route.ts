import { connection } from "next/server";

import { jsonData, jsonError, parseReport, proxyIfRemote } from "@/lib/http";
import { getPriceDataSource } from "@/lib/source";

export async function POST(request: Request) {
  await connection();
  try {
    const proxied = await proxyIfRemote(request);
    if (proxied) return proxied;
    const body = parseReport(await request.json());
    const source = getPriceDataSource();
    const report = await source.submitReport(body);
    const health = await source.health();
    return jsonData(report, health.sample, health.id, 201);
  } catch (error) {
    return jsonError(error);
  }
}
