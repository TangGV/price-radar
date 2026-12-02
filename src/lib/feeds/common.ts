import type { ModelFamily, Provenance, QuotedAmount, QuoteUnit, TokenRate } from "@/lib/types";

export const FEED_UA = "BijiaPublicJSON/1.0 (+https://github.com/TangGV/price-radar; json-feeds-only)";
export const COLLECTOR = "price-radar-public-feeds";

export function num(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) return Number(value);
  return null;
}

/** OpenRouter 路由类哨兵，以及任何明显不是报价的巨大负数。 */
export function isSentinelPrice(value: number | null): boolean {
  return value != null && value <= -100_000;
}

export function usdPerMillion(amount: number | null): TokenRate | null {
  if (amount == null || amount < 0 || !Number.isFinite(amount)) return null;
  return { amount, currency: "USD" };
}

export function cnyPerMillion(amount: number | null): TokenRate | null {
  if (amount == null || amount < 0 || !Number.isFinite(amount)) return null;
  return { amount, currency: "CNY" };
}

export function quoted(amount: number | null, unit: QuoteUnit): QuotedAmount | null {
  if (amount == null || amount < 0 || !Number.isFinite(amount)) return null;
  return { amount, unit };
}

export function familyFromText(text: string): ModelFamily {
  const s = text.toLowerCase();
  if (/claude|anthropic/.test(s)) return "claude";
  if (/gemini/.test(s)) return "gemini";
  if (/grok|\bxai\b|x-ai/.test(s)) return "grok";
  if (/gpt|openai|\bo1\b|\bo3\b|\bo4\b/.test(s)) return "gpt";
  if (/deepseek|qwen|通义|zhipu|\bglm\b|moonshot|kimi|baidu|ernie|文心|doubao|豆包|minimax|stepfun|阶跃|hunyuan|混元|讯飞|internlm|baichuan|百川/.test(s)) {
    return "domestic";
  }
  return "other";
}

export function shortId(prefix: string, ...parts: string[]): string {
  const raw = parts.join("|");
  let hash = 2166136261;
  for (let i = 0; i < raw.length; i += 1) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hex = (hash >>> 0).toString(16).padStart(8, "0");
  const slug = parts
    .join("_")
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .slice(0, 48);
  return `${prefix}_${slug}_${hex}`.slice(0, 80);
}

export function collectedProvenance(input: Omit<Provenance, "kind" | "collector"> & { kind?: Provenance["kind"] }): Provenance {
  return {
    kind: input.kind ?? "collected",
    collector: COLLECTOR,
    sourceSite: input.sourceSite,
    sourceUrl: input.sourceUrl,
    observedAt: input.observedAt,
    collectedAt: input.collectedAt,
    confidence: input.confidence ?? "medium",
    note: input.note,
  };
}

export function hostOf(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    return parsed.hostname;
  } catch {
    return null;
  }
}
