import { CatalogPriceDataSource, fixtureCatalog } from "./catalog-source";
import { CollectedPriceDataSource } from "./collected-source";
import { ApiError } from "./http";
import { PostgresPriceDataSource } from "./postgres-source";
import type { PriceDataSource } from "./types";

export { summarizeGroup } from "./catalog-source";

export class MockPriceDataSource extends CatalogPriceDataSource {
  constructor() {
    super((now) => fixtureCatalog(now));
  }
}

export function getPriceDataSource(): PriceDataSource {
  const mode = process.env.PRICE_DATA_SOURCE ?? "mock";
  if (mode === "mock") return new MockPriceDataSource();
  if (mode === "public" || mode === "file") return new CollectedPriceDataSource();
  if (mode === "postgres") return new PostgresPriceDataSource();
  throw new ApiError(500, "CONFIG", `未知 PRICE_DATA_SOURCE=${mode}。可选 mock、public、file、postgres，或按文档把 http 交给路由代理。`);
}
