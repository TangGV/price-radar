import { FEED_UA } from "./common";

export async function fetchJson(url: string, opts: { etag?: string | null; timeoutMs?: number } = {}): Promise<{ status: number; etag: string | null; cacheControl: string | null; body: unknown | null }> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 45_000);
  try {
    const headers: Record<string, string> = {
      accept: "application/json",
      "user-agent": FEED_UA,
    };
    if (opts.etag) headers["if-none-match"] = opts.etag;
    const res = await fetch(url, { headers, signal: ctrl.signal, redirect: "follow" });
    const etag = res.headers.get("etag");
    const cacheControl = res.headers.get("cache-control");
    if (res.status === 304) return { status: 304, etag, cacheControl, body: null };
    const text = await res.text();
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} ${url} ${text.slice(0, 160)}`);
    }
    return { status: res.status, etag, cacheControl, body: text ? JSON.parse(text) : null };
  } finally {
    clearTimeout(timer);
  }
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
