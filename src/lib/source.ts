import path from "node:path";

import { ApiError } from "./http";
import { ImportedPriceDataSource } from "./imported-source";
import { MockPriceDataSource } from "./mock-source";
import type { PriceDataSource } from "./types";

export function getPriceDataSource(): PriceDataSource {
  const mode = process.env.PRICE_DATA_SOURCE ?? "mock";
  if (mode === "mock") return new MockPriceDataSource();
  if (mode === "file") {
    const file = process.env.PRICE_DATA_IMPORT_PATH || path.join(process.cwd(), "data", "imported", "latest.json");
    return new ImportedPriceDataSource(file);
  }
  throw new ApiError(500, "CONFIG", `未知 PRICE_DATA_SOURCE=${mode}。可选 mock 或 file，或按文档把 http 交给路由代理。`);
}
