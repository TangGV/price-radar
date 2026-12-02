import { Pool, type QueryResult, type QueryResultRow } from "pg";

import { ApiError } from "@/lib/http";

let pool: Pool | null = null;

export function databaseUrl(): string | null {
  const value = process.env.DATABASE_URL?.trim();
  return value ? value : null;
}

export function getPool(): Pool {
  const url = databaseUrl();
  if (!url) {
    throw new ApiError(500, "CONFIG", "PRICE_DATA_SOURCE=postgres 时必须设置 DATABASE_URL。Redis 不能代替数据库。");
  }
  if (!pool) {
    pool = new Pool({ connectionString: url, max: 4, connectionTimeoutMillis: 8_000 });
  }
  return pool;
}

export async function dbQuery<T extends QueryResultRow = QueryResultRow>(text: string, values: unknown[] = []): Promise<QueryResult<T>> {
  return getPool().query<T>(text, values);
}

export async function closePool(): Promise<void> {
  if (!pool) return;
  const current = pool;
  pool = null;
  await current.end();
}
