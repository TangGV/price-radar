import { SCHEMA_VERSION, type PriceDataSource, type PriceModule, type SchemaVersion } from "./types";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

export interface Envelope<T> {
  schemaVersion: SchemaVersion;
  sample: boolean;
  source: string;
  generatedAt: string;
  data: T;
}

export function jsonData<T>(data: T, sample = true, source = "mock", status = 200): Response {
  const body: Envelope<T> = {
    schemaVersion: SCHEMA_VERSION,
    sample,
    source,
    generatedAt: new Date().toISOString(),
    data,
  };
  return Response.json(body, {
    status,
    headers: { "X-Schema-Version": SCHEMA_VERSION, "Cache-Control": "no-store" },
  });
}

export async function jsonFromSource(source: PriceDataSource, module: PriceModule, data: unknown, status = 200): Promise<Response> {
  const health = await source.health();
  return jsonData(data, await source.responseSample(module), health.id, status);
}

export function jsonError(error: unknown): Response {
  if (error instanceof ApiError) {
    return Response.json(
      { schemaVersion: SCHEMA_VERSION, error: { code: error.code, message: error.message } },
      { status: error.status, headers: { "X-Schema-Version": SCHEMA_VERSION } },
    );
  }
  console.error(error);
  return Response.json(
    { schemaVersion: SCHEMA_VERSION, error: { code: "INTERNAL", message: "服务暂时没有完成这次请求。" } },
    { status: 500, headers: { "X-Schema-Version": SCHEMA_VERSION } },
  );
}

export function pageParams(url: URL): { page: number; pageSize: number } {
  const page = Number(url.searchParams.get("page") ?? 1);
  const pageSize = Number(url.searchParams.get("pageSize") ?? 20);
  return {
    page: Number.isFinite(page) ? Math.max(1, Math.floor(page)) : 1,
    pageSize: Number.isFinite(pageSize) ? Math.min(100, Math.max(1, Math.floor(pageSize))) : 20,
  };
}

export function boolParam(url: URL, key: string, fallback: boolean): boolean {
  const value = url.searchParams.get(key);
  if (value == null || value === "") return fallback;
  return value === "1" || value === "true" || value === "yes";
}

export function listParam(url: URL, key: string): string[] {
  const value = url.searchParams.get(key);
  if (!value) return [];
  return value.split(",").map((item) => item.trim()).filter(Boolean);
}

export function oneOf<T extends string>(value: string | null, allowed: readonly T[], fallback: T): T {
  if (value && (allowed as readonly string[]).includes(value)) return value as T;
  return fallback;
}

const REPORT_REASONS = ["not_as_described", "suspected_fraud", "stale_or_oos", "wrong_price", "other"] as const;
const REPORT_TARGETS = ["channel_listing", "channel_group", "relay_quote", "relay_station", "official_plan"] as const;

export function parseReport(body: unknown) {
  if (!body || typeof body !== "object") throw new ApiError(400, "BAD_REQUEST", "请求体需要是 JSON。");
  const record = body as Record<string, unknown>;
  const targetType = record.targetType;
  const reason = record.reason;
  const targetId = typeof record.targetId === "string" ? record.targetId.trim() : "";
  const detail = typeof record.detail === "string" ? record.detail.trim() : "";
  const contact = typeof record.contact === "string" ? record.contact.trim() : undefined;
  if (!(REPORT_TARGETS as readonly string[]).includes(String(targetType))) {
    throw new ApiError(400, "BAD_REQUEST", "targetType 不在允许的范围内。");
  }
  if (!(REPORT_REASONS as readonly string[]).includes(String(reason))) {
    throw new ApiError(400, "BAD_REQUEST", "reason 不在允许的范围内。");
  }
  if (!targetId || targetId.length > 80) throw new ApiError(400, "BAD_REQUEST", "targetId 不能为空，且不超过 80 字。");
  if (detail.length < 4 || detail.length > 800) throw new ApiError(400, "BAD_REQUEST", "请用 4 到 800 字说明问题，不要粘贴密码或验证码。");
  if (/password|密码|session|cookie|token/i.test(detail)) {
    throw new ApiError(400, "BAD_REQUEST", "不要在举报里粘贴密码、验证码、Cookie 或登录态。");
  }
  return {
    targetType: targetType as (typeof REPORT_TARGETS)[number],
    targetId,
    reason: reason as (typeof REPORT_REASONS)[number],
    detail,
    contact: contact ? contact.slice(0, 120) : undefined,
  };
}

export async function proxyIfRemote(request: Request): Promise<Response | null> {
  if ((process.env.PRICE_DATA_SOURCE ?? "mock") !== "http") return null;
  const base = process.env.PRICE_DATA_SOURCE_URL;
  if (!base) {
    return jsonError(new ApiError(500, "CONFIG", "PRICE_DATA_SOURCE=http 时必须设置 PRICE_DATA_SOURCE_URL。"));
  }
  const incoming = new URL(request.url);
  const target = new URL(`${incoming.pathname}${incoming.search}`, base.endsWith("/") ? base : `${base}/`);
  const headers = new Headers();
  const contentType = request.headers.get("content-type");
  if (contentType) headers.set("content-type", contentType);
  headers.set("accept", "application/json");
  const res = await fetch(target, {
    method: request.method,
    headers,
    body: request.method === "GET" || request.method === "HEAD" ? undefined : await request.text(),
    cache: "no-store",
  });
  const text = await res.text();
  return new Response(text, {
    status: res.status,
    headers: {
      "content-type": res.headers.get("content-type") ?? "application/json",
      "X-Schema-Version": SCHEMA_VERSION,
      "X-Price-Source": "http",
    },
  });
}
