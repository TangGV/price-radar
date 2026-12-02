import fs from "node:fs";
import path from "node:path";

import { buildCollectedCatalog } from "../src/lib/feeds/build";
import { fetchJson, sleep } from "../src/lib/feeds/fetch-json";
import type { GrandetBoardResponse } from "../src/lib/feeds/map-grandet";
import type { LlmModelsFile, LlmProvidersFile } from "../src/lib/feeds/map-llmpricing";
import type { PriceAiSnapshot } from "../src/lib/feeds/map-priceai";
import type { ZicqRankings } from "../src/lib/feeds/map-zicq";

const PRICEAI_LATEST = "https://data.priceai.cc/latest.json";
const LLMPRICING_MODELS = "https://llmpricing.dev/api/models.json";
const LLMPRICING_PROVIDERS = "https://llmpricing.dev/api/providers.json";
const ZICQ_RANKINGS = "https://zicq.com/data/llm-rankings.json";
const GRANDET_MODELS = "https://grandet.ai/api/v1/models";
const GRANDET_BOARD = "https://grandet.ai/api/v1/board";

const cacheDir = path.resolve(process.env.PRICE_FEED_CACHE_DIR ?? path.join("data", "collected", "cache"));
const outFile = path.resolve(process.env.PRICE_COLLECT_OUT ?? path.join("data", "collected", "latest.json"));
const delayMs = positiveInt(process.env.PRICE_FEED_DELAY_MS, 700);
const boardLimit = Math.min(20, positiveInt(process.env.PRICE_GRANDET_BOARD_LIMIT, 2));
const maxModels = process.env.PRICE_GRANDET_MAX_MODELS == null || process.env.PRICE_GRANDET_MAX_MODELS === ""
  ? 0
  : positiveInt(process.env.PRICE_GRANDET_MAX_MODELS, 0);

async function main() {
  fs.mkdirSync(cacheDir, { recursive: true });
  const warnings: string[] = [];
  const generatedAt = new Date().toISOString();

  const priceai = await loadPriceAi(warnings);
  const llm = await loadLlmPricing(warnings);
  const zicq = await loadZicq(warnings);
  const grandetBoards = await loadGrandet(warnings);

  const doc = buildCollectedCatalog({
    generatedAt,
    priceai,
    llmpricing: llm,
    zicq,
    grandetBoards,
    warnings,
  });
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  const tmp = `${outFile}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(doc));
  fs.renameSync(tmp, outFile);
  if (process.env.DATABASE_URL?.trim()) {
    const { upsertCollectedDocument } = await import("../src/lib/db/upsert");
    const saved = await upsertCollectedDocument(doc);
    console.log(`postgres upserted run=${saved.runId} history=${saved.historyInserted}`);
  } else if (process.env.PRICE_COLLECT_REQUIRE_DB === "1") {
    throw new Error("PRICE_COLLECT_REQUIRE_DB=1 但没有 DATABASE_URL。采集结果不能只留在 Redis 或内存里。");
  } else {
    console.log("DATABASE_URL 未设置，只写了 JSON 快照。");
  }
  console.log(
    JSON.stringify(
      {
        outFile,
        generatedAt,
        channels: doc.channels.listings.length,
        groups: doc.channels.groups.length,
        officialModels: doc.officialApi.models.length,
        relayQuotes: doc.relays.quotes.length,
        stations: doc.relays.stations.length,
        warnings: doc.warnings.length,
      },
      null,
      2,
    ),
  );
}

async function loadPriceAi(warnings: string[]) {
  const pointerRes = await fetchJson(PRICEAI_LATEST);
  const pointer = pointerRes.body as { snapshot_id?: string; snapshot_url?: string; generated_at?: string };
  if (!pointer?.snapshot_id || !pointer.snapshot_url) throw new Error("PriceAI latest.json 缺少 snapshot_id 或 snapshot_url");
  assertSnapshotUrl(pointer.snapshot_url);
  const file = path.join(cacheDir, "priceai", `${pointer.snapshot_id}.json`);
  if (!fs.existsSync(file)) {
    await sleep(delayMs);
    const snap = await fetchJson(pointer.snapshot_url);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(snap.body));
    console.log(`priceai snapshot downloaded ${pointer.snapshot_id}`);
  } else {
    console.log(`priceai snapshot cached ${pointer.snapshot_id}`);
  }
  const snapshot = JSON.parse(fs.readFileSync(file, "utf8")) as PriceAiSnapshot;
  if (snapshot.schema_version && snapshot.schema_version !== "price-radar.v1") {
    warnings.push(`PriceAI schema_version=${snapshot.schema_version}，仍按 v1 字段读取`);
  }
  return { snapshot: { ...snapshot, snapshot_url: pointer.snapshot_url }, snapshotUrl: pointer.snapshot_url };
}

function assertSnapshotUrl(raw: string) {
  const url = new URL(raw);
  if (url.protocol !== "https:" || url.hostname !== "data.priceai.cc" || !url.pathname.startsWith("/v1/snapshots/")) {
    throw new Error(`拒绝的 PriceAI 快照地址：${raw}`);
  }
}

async function loadLlmPricing(warnings: string[]) {
  const models = await cachedJson<LlmModelsFile>(LLMPRICING_MODELS, path.join(cacheDir, "llmpricing-models.json"), warnings);
  await sleep(delayMs);
  const providers = await cachedJson<LlmProvidersFile>(LLMPRICING_PROVIDERS, path.join(cacheDir, "llmpricing-providers.json"), warnings);
  return { models, providers };
}

async function loadZicq(warnings: string[]) {
  return cachedJson<ZicqRankings>(ZICQ_RANKINGS, path.join(cacheDir, "zicq-llm-rankings.json"), warnings);
}

async function cachedJson<T>(url: string, file: string, warnings: string[]): Promise<T> {
  const metaPath = `${file}.meta.json`;
  const etag = fs.existsSync(metaPath) ? (JSON.parse(fs.readFileSync(metaPath, "utf8")) as { etag?: string }).etag : undefined;
  try {
    const res = await fetchJson(url, { etag });
    if (res.status === 304 && fs.existsSync(file)) {
      console.log(`cached ${url}`);
      return JSON.parse(fs.readFileSync(file, "utf8")) as T;
    }
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(res.body));
    fs.writeFileSync(metaPath, JSON.stringify({ etag: res.etag, cacheControl: res.cacheControl, fetchedAt: new Date().toISOString() }));
    console.log(`downloaded ${url}`);
    return res.body as T;
  } catch (error) {
    if (fs.existsSync(file)) {
      warnings.push(`${url} 刷新失败，使用缓存：${error instanceof Error ? error.message : String(error)}`);
      return JSON.parse(fs.readFileSync(file, "utf8")) as T;
    }
    throw error;
  }
}

async function loadGrandet(warnings: string[]): Promise<GrandetBoardResponse[]> {
  const catalog = await loadGrandetModels(warnings);
  const selected = maxModels > 0 ? catalog.slice(0, maxModels) : catalog;
  const boards: GrandetBoardResponse[] = [];
  let index = 0;
  for (const model of selected) {
    index += 1;
    const safe = model.id.replace(/[^a-zA-Z0-9._-]/g, "_");
    const file = path.join(cacheDir, "grandet-boards", `${safe}.json`);
    try {
      if (!fs.existsSync(file)) {
        await sleep(delayMs);
        const url = `${GRANDET_BOARD}?model=${encodeURIComponent(model.id)}&view=compact&limit=${boardLimit}`;
        const res = await fetchJson(url);
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, JSON.stringify(res.body));
      }
      boards.push(JSON.parse(fs.readFileSync(file, "utf8")) as GrandetBoardResponse);
    } catch (error) {
      warnings.push(`Grandet ${model.id} 失败：${error instanceof Error ? error.message : String(error)}`);
    }
    if (index % 25 === 0 || index === selected.length) {
      console.log(`grandet boards ${index}/${selected.length}`);
    }
  }
  return boards;
}

async function loadGrandetModels(warnings: string[]): Promise<Array<{ id: string }>> {
  const file = path.join(cacheDir, "grandet-models.json");
  if (fs.existsSync(file)) {
    console.log("grandet catalog cached");
    return JSON.parse(fs.readFileSync(file, "utf8")) as Array<{ id: string }>;
  }
  const models: Array<{ id: string }> = [];
  let page = 1;
  let pages = 1;
  while (page <= pages) {
    await sleep(delayMs);
    const res = await fetchJson(`${GRANDET_MODELS}?page=${page}`);
    const body = res.body as {
      pagination?: { pages?: number };
      data?: { items?: Array<{ id?: string }> };
    };
    pages = body.pagination?.pages ?? page;
    for (const item of body.data?.items ?? []) {
      if (item.id && /^[a-zA-Z0-9_./:-]{1,180}$/.test(item.id)) models.push({ id: item.id });
      else if (item.id) warnings.push(`跳过异常 Grandet 模型 id：${item.id}`);
    }
    console.log(`grandet catalog page ${page}/${pages}`);
    page += 1;
  }
  fs.writeFileSync(file, JSON.stringify(models));
  return models;
}

function positiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number(value ?? fallback);
  if (!Number.isFinite(parsed) || parsed < 0) return fallback;
  return Math.floor(parsed);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    const { closePool } = await import("../src/lib/db/pool");
    await closePool();
  });
