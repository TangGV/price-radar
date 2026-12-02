import { documentToCatalog } from "./collected-source";
import { CatalogPriceDataSource } from "./catalog-source";
import { loadCollectedDocument } from "./db/load";

export class PostgresPriceDataSource extends CatalogPriceDataSource {
  constructor() {
    super(async (now) => {
      const catalog = documentToCatalog(await loadCollectedDocument(), now);
      return {
        ...catalog,
        sourceId: "postgres",
        sourceName: "PostgreSQL 采集目录",
        mode: "postgres",
      };
    });
  }
}
