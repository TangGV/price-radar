import type { CollectedDocument } from "@/lib/feeds/build";
import { ApiError } from "@/lib/http";
import type { CatalogIndex, OfficialModel, RelayQuote } from "@/lib/types";

import { readCachedDocument, writeCachedDocument } from "./cache";
import { dbQuery } from "./pool";
import { documentFromRows, type ListingRow, type ProductRow, type QuoteRow } from "./rows";

/** The catalog changes only after a collect run. A short in-process TTL keeps every request off the database. */
const TTL_MS = Number(process.env.PRICE_DB_CACHE_MS ?? 60_000);
let memory: { at: number; doc: CollectedDocument } | null = null;
let indexMemory: { at: number; index: CatalogIndex } | null = null;

export function resetDocumentCache(): void {
  memory = null;
  indexMemory = null;
}

/** Metadata and sitemap only need ids and names, not every price payload. */
export async function loadCatalogIndexFromDb(): Promise<CatalogIndex> {
  if (indexMemory && Date.now() - indexMemory.at < TTL_MS) return indexMemory.index;
  const [products, runs] = await Promise.all([
    dbQuery<{ id: string; kind: string; name: string; sample: boolean; subtitle: string | null; software: string | null }>(
      `SELECT id, kind, name, sample, payload->>'subtitle' AS subtitle, payload->>'software' AS software
       FROM products`,
    ),
    dbQuery<{ generated_at: Date | string }>("SELECT generated_at FROM collect_runs ORDER BY id DESC LIMIT 1"),
  ]);
  const generated = runs.rows[0]?.generated_at;
  const index: CatalogIndex = {
    generatedAt: generated instanceof Date ? generated.toISOString() : generated ? String(generated) : new Date().toISOString(),
    channelGroups: products.rows
      .filter((row) => row.kind === "card_group")
      .map((row) => ({ id: row.id, name: row.name, subtitle: row.subtitle ?? undefined, sample: row.sample })),
    relays: products.rows
      .filter((row) => row.kind === "relay_station")
      .map((row) => ({ id: row.id, name: row.name, subtitle: row.software ?? undefined, sample: row.sample })),
    // Official subscription plans have no qualified list-price source in Phase-1, so this stays empty.
    officialPlans: [],
  };
  indexMemory = { at: Date.now(), index };
  return index;
}

export async function loadCollectedDocument(): Promise<CollectedDocument> {
  if (memory && Date.now() - memory.at < TTL_MS) return memory.doc;
  const cached = await readCachedDocument();
  if (cached) {
    memory = { at: Date.now(), doc: cached };
    return cached;
  }
  const doc = await readFromDatabase();
  memory = { at: Date.now(), doc };
  await writeCachedDocument(doc);
  return doc;
}

async function readFromDatabase(): Promise<CollectedDocument> {
  const [sources, products, listings, quotes, runs] = await Promise.all([
    dbQuery<{ id: string; feed_url: string | null; note: string | null; attribution: string }>(
      "SELECT id, feed_url, note, attribution FROM sources",
    ),
    dbQuery<{ kind: ProductRow["kind"]; payload: ProductRow["payload"] }>("SELECT kind, payload FROM products"),
    dbQuery<{ payload: ListingRow["payload"] }>("SELECT payload FROM listings"),
    dbQuery<{ record_type: QuoteRow["recordType"]; payload: OfficialModel | RelayQuote }>(
      "SELECT record_type, payload FROM quotes",
    ),
    dbQuery<{ generated_at: Date | string; warnings: string[] }>(
      "SELECT generated_at, warnings FROM collect_runs ORDER BY id DESC LIMIT 1",
    ),
  ]);
  if (runs.rows.length === 0) {
    throw new ApiError(500, "CONFIG", "PostgreSQL 里还没有采集记录。先执行 npm run db:migrate，再在设置了 DATABASE_URL 时运行 npm run collect。");
  }
  const generated = runs.rows[0]?.generated_at;
  const doc = documentFromRows({
    generatedAt: generated instanceof Date ? generated.toISOString() : String(generated),
    attributions: [...new Set(sources.rows.map((row) => row.attribution).filter(Boolean))],
    warnings: Array.isArray(runs.rows[0]?.warnings) ? runs.rows[0].warnings : [],
    sources: sources.rows
      .filter((row) => row.id !== "fx-sample")
      .map((row) => ({
        id: row.id,
        name: row.id,
        site: null,
        feedUrl: row.feed_url,
        license: null,
        attribution: row.attribution,
        note: row.note,
      })),
    products: products.rows.map((row) => ({
      id: "",
      module: "channels" as const,
      kind: row.kind,
      name: "",
      family: null,
      compareKey: null,
      sample: false,
      sourceId: null,
      payload: row.payload,
    })),
    listings: listings.rows.map((row) => ({ payload: row.payload }) as ListingRow),
    quotes: quotes.rows.map((row) => ({ recordType: row.record_type, payload: row.payload }) as QuoteRow),
  });
  for (const quote of doc.relays.quotes) {
    const kind = quote.quoteKind ?? "blended_ratio";
    if (kind !== "blended_ratio") quote.blendedRatio = null;
  }
  return doc;
}
