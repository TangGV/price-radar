import type { CollectedDocument } from "@/lib/feeds/build";

const KEY = "catalog:document";
let clientPromise: Promise<CacheClient | null> | null = null;

interface CacheClient {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, mode: "EX", ttl: number): Promise<unknown>;
  del(key: string): Promise<unknown>;
}

function prefix(): string {
  const raw = process.env.REDIS_KEY_PREFIX?.trim() || "aiprice:";
  return raw.endsWith(":") ? raw : `${raw}:`;
}

async function client(): Promise<CacheClient | null> {
  const url = process.env.REDIS_URL?.trim();
  if (!url) return null;
  if (!clientPromise) {
    clientPromise = (async () => {
      try {
        const { default: Redis } = await import("ioredis");
        const redis = new Redis(url, {
          keyPrefix: prefix(),
          maxRetriesPerRequest: 1,
          connectTimeout: 800,
          enableOfflineQueue: false,
          lazyConnect: true,
        });
        await redis.connect();
        return redis as unknown as CacheClient;
      } catch (error) {
        console.error("Redis 不可用，改为直接读 PostgreSQL。", error instanceof Error ? error.message : "error");
        return null;
      }
    })();
  }
  return clientPromise;
}

export async function readCachedDocument(): Promise<CollectedDocument | null> {
  const redis = await client();
  if (!redis) return null;
  try {
    const raw = await redis.get(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CollectedDocument;
    if (parsed?.schemaVersion !== "1.1.0") return null;
    return parsed;
  } catch (error) {
    console.error("读取 Redis 缓存失败。", error instanceof Error ? error.message : "error");
    return null;
  }
}

export async function writeCachedDocument(doc: CollectedDocument): Promise<void> {
  const redis = await client();
  if (!redis) return;
  try {
    await redis.set(KEY, JSON.stringify(doc), "EX", 120);
  } catch (error) {
    console.error("写入 Redis 缓存失败。", error instanceof Error ? error.message : "error");
  }
}

export async function clearCachedDocument(): Promise<void> {
  const redis = await client();
  if (!redis) return;
  try {
    await redis.del(KEY);
  } catch {
    // Cache is optional. The database write already succeeded.
  }
}
