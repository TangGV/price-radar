import { connection } from "next/server";

import { jsonData, jsonError, parseReport, proxyIfRemote } from "@/lib/http";
import { getPriceDataSource } from "@/lib/mock-source";

export async function POST(request: Request) {
  await connection();
  try {
    const proxied = await proxyIfRemote(request);
    if (proxied) return proxied;
    const body = parseReport(await request.json());
    const report = await getPriceDataSource().submitReport(body);
    return jsonData(report, true, "mock", 201);
  } catch (error) {
    return jsonError(error);
  }
}
