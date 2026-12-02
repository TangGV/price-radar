import type { CollectedDocument } from "@/lib/feeds/build";
import { fixtures } from "@/lib/catalog";

import { clearCachedDocument } from "./cache";
import { getPool } from "./pool";
import { rowsFromCollected, type ListingRow, type ProductRow, type QuoteRow, type SourceRow } from "./rows";

export async function upsertCollectedDocument(doc: CollectedDocument): Promise<{ runId: number; listings: number; quotes: number; historyInserted: number }> {
  const rows = rowsFromCollected(doc, fixtures().fx);
  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    for (const source of rows.sources) {
      await client.query(
        `INSERT INTO sources (id, name, site, feed_url, license, attribution, note, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, now())
         ON CONFLICT (id) DO UPDATE SET
           name = EXCLUDED.name,
           site = EXCLUDED.site,
           feed_url = EXCLUDED.feed_url,
           license = EXCLUDED.license,
           attribution = EXCLUDED.attribution,
           note = EXCLUDED.note,
           updated_at = now()`,
        [source.id, source.name, source.site, source.feedUrl, source.license, source.attribution, source.note],
      );
    }
    const run = await client.query<{ id: string }>(
      `INSERT INTO collect_runs (generated_at, schema_version, stats, warnings)
       VALUES ($1, $2, $3::jsonb, $4::jsonb)
       RETURNING id`,
      [
        doc.generatedAt,
        doc.schemaVersion,
        JSON.stringify({
          groups: doc.channels.groups.length,
          listings: doc.channels.listings.length,
          models: doc.officialApi.models.length,
          stations: doc.relays.stations.length,
          quotes: doc.relays.quotes.length,
        }),
        JSON.stringify(doc.warnings),
      ],
    );
    const runId = Number(run.rows[0]?.id);
    await upsertProducts(client, rows.products);
    await upsertListings(client, rows.listings);
    await upsertQuotes(client, rows.quotes);
    await deleteMissing(client, "listings", rows.listings.map((row) => row.id));
    await deleteMissing(client, "quotes", rows.quotes.map((row) => row.id));
    await deleteMissing(client, "products", rows.products.map((row) => row.id));
    const historyInserted = await insertHistory(client, runId, rows.listings, rows.quotes, rows.fx.fingerprint, rows.fx);
    await client.query(
      `INSERT INTO fx_rates (id, base_ccy, quote_ccy, rate, as_of, source_id, sample, payload, collected_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9)
       ON CONFLICT (id) DO UPDATE SET
         rate = EXCLUDED.rate,
         as_of = EXCLUDED.as_of,
         source_id = EXCLUDED.source_id,
         sample = EXCLUDED.sample,
         payload = EXCLUDED.payload,
         collected_at = EXCLUDED.collected_at`,
      [rows.fx.id, rows.fx.base, rows.fx.quote, rows.fx.rate, rows.fx.asOf, rows.fx.sourceId, rows.fx.sample, JSON.stringify(rows.fx.payload), rows.fx.collectedAt],
    );
    await client.query("COMMIT");
    await clearCachedDocument();
    return { runId, listings: rows.listings.length, quotes: rows.quotes.length, historyInserted };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

type SqlClient = {
  query: (text: string, values?: unknown[]) => Promise<{ rows: Array<Record<string, unknown>>; rowCount: number | null }>;
};

async function upsertProducts(client: SqlClient, products: ProductRow[]) {
  for (const row of products) {
    await client.query(
      `INSERT INTO products (id, module, kind, name, family, compare_key, sample, source_id, payload, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, now())
       ON CONFLICT (id) DO UPDATE SET
         module = EXCLUDED.module,
         kind = EXCLUDED.kind,
         name = EXCLUDED.name,
         family = EXCLUDED.family,
         compare_key = EXCLUDED.compare_key,
         sample = EXCLUDED.sample,
         source_id = EXCLUDED.source_id,
         payload = EXCLUDED.payload,
         updated_at = now()`,
      [row.id, row.module, row.kind, row.name, row.family, row.compareKey, row.sample, row.sourceId, JSON.stringify(row.payload)],
    );
  }
}

async function upsertListings(client: SqlClient, listings: ListingRow[]) {
  for (const row of listings) {
    await client.query(
      `INSERT INTO listings (id, product_id, source_id, price_cny, currency, stock, observed_at, collected_at, sample, payload, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, now())
       ON CONFLICT (id) DO UPDATE SET
         product_id = EXCLUDED.product_id,
         source_id = EXCLUDED.source_id,
         price_cny = EXCLUDED.price_cny,
         currency = EXCLUDED.currency,
         stock = EXCLUDED.stock,
         observed_at = EXCLUDED.observed_at,
         collected_at = EXCLUDED.collected_at,
         sample = EXCLUDED.sample,
         payload = EXCLUDED.payload,
         updated_at = now()`,
      [row.id, row.productId, row.sourceId, row.priceCny, row.currency, row.stock, row.observedAt, row.collectedAt, row.sample, JSON.stringify(row.payload)],
    );
  }
}

async function upsertQuotes(client: SqlClient, quotes: QuoteRow[]) {
  for (const row of quotes) {
    await client.query(
      `INSERT INTO quotes (
         id, product_id, source_id, record_type, quote_kind, price_layer, unit,
         input_amount, output_amount, currency, observed_at, collected_at, sample, payload, updated_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14::jsonb, now())
       ON CONFLICT (id) DO UPDATE SET
         product_id = EXCLUDED.product_id,
         source_id = EXCLUDED.source_id,
         record_type = EXCLUDED.record_type,
         quote_kind = EXCLUDED.quote_kind,
         price_layer = EXCLUDED.price_layer,
         unit = EXCLUDED.unit,
         input_amount = EXCLUDED.input_amount,
         output_amount = EXCLUDED.output_amount,
         currency = EXCLUDED.currency,
         observed_at = EXCLUDED.observed_at,
         collected_at = EXCLUDED.collected_at,
         sample = EXCLUDED.sample,
         payload = EXCLUDED.payload,
         updated_at = now()`,
      [
        row.id,
        row.productId,
        row.sourceId,
        row.recordType,
        row.quoteKind,
        row.priceLayer,
        row.unit,
        row.inputAmount,
        row.outputAmount,
        row.currency,
        row.observedAt,
        row.collectedAt,
        row.sample,
        JSON.stringify(row.payload),
      ],
    );
  }
}

async function deleteMissing(client: SqlClient, table: "listings" | "quotes" | "products", ids: string[]) {
  if (ids.length === 0) {
    await client.query(`DELETE FROM ${table}`);
    return;
  }
  await client.query(`DELETE FROM ${table} WHERE NOT (id = ANY($1::text[]))`, [ids]);
}

async function insertHistory(
  client: SqlClient,
  runId: number,
  listings: ListingRow[],
  quotes: QuoteRow[],
  fxFingerprint: string,
  fx: { sourceId: string; rate: number; sample: boolean; collectedAt: string; asOf: string; payload: unknown; fingerprint: string },
): Promise<number> {
  let inserted = 0;
  const write = async (values: unknown[]) => {
    const result = await client.query(
      `INSERT INTO price_history (run_id, entity_type, entity_id, source_id, observed_at, collected_at, amount, currency, unit, quote_kind, fingerprint, payload)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb)
       ON CONFLICT (fingerprint) DO NOTHING`,
      values,
    );
    inserted += result.rowCount ?? 0;
  };
  for (const row of listings) {
    await write([runId, "listing", row.id, row.sourceId, row.observedAt, row.collectedAt, row.priceCny, row.currency, "cny_cash", "card_shop", row.fingerprint, JSON.stringify({ priceCny: row.priceCny, stock: row.stock })]);
  }
  for (const row of quotes) {
    await write([
      runId,
      row.recordType,
      row.id,
      row.sourceId,
      row.observedAt,
      row.collectedAt,
      row.inputAmount,
      row.currency,
      row.unit,
      row.quoteKind,
      row.fingerprint,
      JSON.stringify({ input: row.inputAmount, output: row.outputAmount, unit: row.unit, quoteKind: row.quoteKind, priceLayer: row.priceLayer }),
    ]);
  }
  await write([runId, "fx", "usd-cny", fx.sourceId, null, fx.collectedAt, fx.rate, "CNY", "usd_cny", "fx", fxFingerprint, JSON.stringify(fx.payload)]);
  return inserted;
}
