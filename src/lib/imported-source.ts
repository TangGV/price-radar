import path from "node:path";

import { ApiError } from "./http";
import { ImportError, clearImportCache, loadImportDocument } from "./import-catalog";
import { MockPriceDataSource } from "./mock-source";
import { catalogFromImport } from "./price-catalog";

export function importPathFromEnv(): string {
  return process.env.PRICE_DATA_IMPORT_PATH || path.join(process.cwd(), "data", "imported", "latest.json");
}

export class ImportedPriceDataSource extends MockPriceDataSource {
  constructor(filePath: string = importPathFromEnv()) {
    let catalog;
    try {
      catalog = catalogFromImport(loadImportDocument(filePath));
    } catch (error) {
      if (error instanceof ImportError) throw new ApiError(500, "CONFIG", error.message);
      throw error;
    }
    super(catalog);
  }
}

export function resetImportedSourceCache(): void {
  clearImportCache();
}
