import { extractLoosePrice, keepAsForumSignal, moduleHintFor, signalConfidence } from "./signals";
import type { ForumPriceSignal, Provenance } from "./types";

const TOPIC_COLUMNS = ["来源", "分类", "标题", "作者", "链接", "发布时间", "浏览量", "回复数"] as const;
const COMMENT_COLUMNS = ["来源", "帖子标题", "帖子链接", "楼层", "作者", "内容", "发布时间"] as const;

export interface CollectRecord {
  source?: string;
  url?: string;
  kind?: string;
  record_type?: string;
  type?: string;
  fields?: Record<string, unknown>;
}

export interface CollectResult {
  meta?: { finished_at?: string; started_at?: string };
  records?: CollectRecord[];
}

export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }
    if (ch === '"') {
      quoted = true;
    } else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (ch !== "\r") {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((item) => item.some((value) => value.trim() !== ""));
}

export function rowsToObjects(text: string): Array<Record<string, string>> {
  const rows = parseCsv(text);
  if (rows.length === 0) return [];
  const header = rows[0].map((item, index) => (index === 0 ? item.replace(/^\uFEFF/, "") : item).trim());
  return rows.slice(1).map((row) => {
    const record: Record<string, string> = {};
    header.forEach((key, index) => {
      record[key] = (row[index] ?? "").trim();
    });
    return record;
  });
}

export function normalizeSourceSite(value: string): string {
  const token = value.trim().toLowerCase().replace(/\s+/g, "");
  if (token.includes("nodeseek")) return "nodeseek";
  if (token.includes("v2ex")) return "v2ex";
  if (token.includes("linux.do") || token.includes("linuxdo")) return "linux.do";
  return token || "unknown";
}

/**
 * NodeSeek 帖子地址是 `/post-<id>-<页码>`。同一帖的第 1 页和第 2 页收成
 * `https://www.nodeseek.com/post-<id>-1`，方便主题和评论共用一条稳定链接。
 */
export function canonicalSourceUrl(raw: string): string {
  const trimmed = raw.trim();
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return trimmed;
  }
  url.hash = "";
  url.search = "";
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  if (host === "nodeseek.com") {
    const match = url.pathname.match(/^\/post-(\d+)(?:-\d+)?\/?$/i);
    if (match) {
      url.protocol = "https:";
      url.hostname = "www.nodeseek.com";
      url.pathname = `/post-${match[1]}-1`;
    }
  } else {
    url.protocol = url.protocol.toLowerCase();
    url.hostname = url.hostname.toLowerCase();
    if (url.pathname.length > 1) url.pathname = url.pathname.replace(/\/+$/, "");
  }
  return url.toString();
}

export function toIsoTime(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (/^\d{4}-\d{2}-\d{2}T/.test(trimmed)) {
    const parsed = Date.parse(trimmed);
    return Number.isNaN(parsed) ? trimmed : new Date(parsed).toISOString();
  }
  const normalized = trimmed.replace(/\//g, "-").replace(" ", "T");
  const parsed = Date.parse(normalized);
  if (Number.isNaN(parsed)) return trimmed;
  return new Date(parsed).toISOString();
}

function provenanceFor(signal: {
  sourceSite: string;
  sourceUrl: string;
  collectedAt: string;
}): Provenance {
  return {
    kind: "collected",
    sourceSite: signal.sourceSite,
    sourceUrl: signal.sourceUrl,
    collector: "lead-scraper",
    collectedAt: signal.collectedAt,
    confidence: "low",
    note: "论坛帖或评论，只是研究线索，不是官方价，也不进入默认可买最低价",
  };
}

function buildSignal(input: {
  recordType: "topic" | "comment";
  sourceSite: string;
  sourceUrl: string;
  title: string;
  author?: string;
  category?: string;
  publishedAt?: string;
  collectedAt: string;
  excerpt?: string;
  floor?: string;
}): ForumPriceSignal | null {
  const text = `${input.title}\n${input.excerpt ?? ""}`;
  if (!keepAsForumSignal(text)) return null;
  const sourceUrl = canonicalSourceUrl(input.sourceUrl);
  if (!sourceUrl) return null;
  const floor = input.floor?.trim();
  const idBase = `${input.sourceSite}:${input.recordType}:${sourceUrl}`;
  const extracted = extractLoosePrice(text);
  return {
    id: floor ? `${idBase}#${floor}` : idBase,
    recordType: input.recordType,
    sourceSite: input.sourceSite,
    sourceUrl,
    title: input.title.trim(),
    author: input.author?.trim() || undefined,
    category: input.category?.trim() || undefined,
    publishedAt: input.publishedAt,
    collectedAt: input.collectedAt,
    excerpt: input.excerpt?.trim() || undefined,
    moduleHint: moduleHintFor(text),
    confidence: signalConfidence(),
    extracted,
    sample: false,
    provenance: provenanceFor({ sourceSite: input.sourceSite, sourceUrl, collectedAt: input.collectedAt }),
  };
}

export function assertTopicHeader(header: string[]): void {
  const got = header.map((item) => item.replace(/^\uFEFF/, "").trim());
  for (const column of TOPIC_COLUMNS) {
    if (!got.includes(column)) throw new Error(`主题 CSV 缺少列「${column}」`);
  }
}

export function assertCommentHeader(header: string[]): void {
  const got = header.map((item) => item.replace(/^\uFEFF/, "").trim());
  for (const column of COMMENT_COLUMNS) {
    if (!got.includes(column)) throw new Error(`评论 CSV 缺少列「${column}」`);
  }
}

export function mapTopicCsv(text: string, collectedAt: string): ForumPriceSignal[] {
  const table = parseCsv(text);
  if (table.length === 0) return [];
  assertTopicHeader(table[0]);
  return rowsToObjects(text).flatMap((row) => {
    const signal = buildSignal({
      recordType: "topic",
      sourceSite: normalizeSourceSite(row["来源"] ?? ""),
      sourceUrl: row["链接"] ?? "",
      title: row["标题"] ?? "",
      author: row["作者"],
      category: row["分类"],
      publishedAt: toIsoTime(row["发布时间"]),
      collectedAt,
    });
    return signal ? [signal] : [];
  });
}

export function mapCommentCsv(text: string, collectedAt: string): ForumPriceSignal[] {
  const table = parseCsv(text);
  if (table.length === 0) return [];
  assertCommentHeader(table[0]);
  return rowsToObjects(text).flatMap((row) => {
    const signal = buildSignal({
      recordType: "comment",
      sourceSite: normalizeSourceSite(row["来源"] ?? ""),
      sourceUrl: row["帖子链接"] ?? "",
      title: row["帖子标题"] ?? "",
      author: row["作者"],
      publishedAt: toIsoTime(row["发布时间"]),
      collectedAt,
      excerpt: row["内容"],
      floor: row["楼层"],
    });
    return signal ? [signal] : [];
  });
}

function field(record: CollectRecord, ...keys: string[]): string {
  const bag = record.fields ?? {};
  for (const key of keys) {
    const value = bag[key];
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number") return String(value);
  }
  return "";
}

export function mapCollectResult(result: CollectResult, collectedAt?: string): ForumPriceSignal[] {
  const when = collectedAt || toIsoTime(result.meta?.finished_at) || new Date().toISOString();
  const signals: ForumPriceSignal[] = [];
  for (const record of result.records ?? []) {
    const sourceSite = normalizeSourceSite(field(record, "来源", "source") || record.source || "");
    const kindRaw = `${record.kind ?? record.record_type ?? record.type ?? field(record, "类型")}`.toLowerCase();
    const recordType: "topic" | "comment" =
      kindRaw.includes("comment") || kindRaw.includes("评论") || field(record, "楼层") ? "comment" : "topic";
    const sourceUrl = field(record, "链接", "帖子链接", "url") || record.url || "";
    const title = field(record, "标题", "帖子标题", "title");
    const signal = buildSignal({
      recordType,
      sourceSite,
      sourceUrl,
      title,
      author: field(record, "作者", "author"),
      category: field(record, "分类", "category"),
      publishedAt: toIsoTime(field(record, "发布时间", "published_at")),
      collectedAt: when,
      excerpt: field(record, "内容", "content", "summary"),
      floor: field(record, "楼层"),
    });
    if (signal) signals.push(signal);
  }
  return signals;
}

export function dedupeSignals(signals: ForumPriceSignal[]): ForumPriceSignal[] {
  const seen = new Set<string>();
  const unique: ForumPriceSignal[] = [];
  for (const signal of signals) {
    if (seen.has(signal.id)) continue;
    seen.add(signal.id);
    unique.push(signal);
  }
  return unique;
}
