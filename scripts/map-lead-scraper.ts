/**
 * 把 lead-scraper 的主题 CSV、评论 CSV 或 CollectResult JSON 收成比价雷达导入文件。
 *
 * 价格模块留空。论坛帖只进 signals，不进卡网、官方订阅、官方 API 或中转。
 * 不读取私有仓库里的大批量 leads/，也不连接采集站。
 *
 * DC 面板的 items 行（site, url, title, author, published, summary）以后可以映射成
 * 同一种 ForumPriceSignal。这里不建 DC 客户端。
 *
 * 用法：
 *   npx tsx scripts/map-lead-scraper.ts --input data/runs/<时间戳> --out data/imported/latest.json
 *   npx tsx scripts/map-lead-scraper.ts --topics topics.csv --comments comments.csv --collected-at 2026-11-30T11:45:00Z --out data/imported/latest.json
 */
import fs from "node:fs";
import path from "node:path";

import { dedupeSignals, mapCollectResult, mapCommentCsv, mapTopicCsv, type CollectResult } from "../src/lib/map-lead-scraper";
import { IMPORT_SCHEMA_VERSION } from "../src/lib/types";

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  if (index < 0) return undefined;
  return process.argv[index + 1];
}

function stampFromDir(dir: string): string | undefined {
  const base = path.basename(dir);
  const match = base.match(/^(\d{4})(\d{2})(\d{2})_(\d{2})(\d{2})(\d{2})$/);
  if (!match) return undefined;
  const [, year, month, day, hour, minute, second] = match;
  return new Date(`${year}-${month}-${day}T${hour}:${minute}:${second}+09:00`).toISOString();
}

function readDir(dir: string, collectedAt: string) {
  const signals = [];
  for (const name of fs.readdirSync(dir)) {
    const file = path.join(dir, name);
    if (!fs.statSync(file).isFile()) continue;
    const text = fs.readFileSync(file, "utf8");
    if (name.endsWith(".json")) {
      signals.push(...mapCollectResult(JSON.parse(text) as CollectResult, collectedAt));
      continue;
    }
    if (!name.endsWith(".csv")) continue;
    const header = text.replace(/^\uFEFF/, "").split(/\r?\n/, 1)[0] ?? "";
    if (header.includes("帖子链接")) signals.push(...mapCommentCsv(text, collectedAt));
    else if (header.includes("标题") && header.includes("链接")) signals.push(...mapTopicCsv(text, collectedAt));
  }
  return signals;
}

const input = arg("--input");
const topics = arg("--topics");
const comments = arg("--comments");
const jsonFile = arg("--json");
const out = arg("--out") ?? path.join(process.cwd(), "data", "imported", "latest.json");
const collectedAt =
  arg("--collected-at") ||
  (input ? stampFromDir(path.basename(path.resolve(input))) : undefined) ||
  new Date().toISOString();

const signals = dedupeSignals([
  ...(input ? readDir(path.resolve(input), collectedAt) : []),
  ...(topics ? mapTopicCsv(fs.readFileSync(path.resolve(topics), "utf8"), collectedAt) : []),
  ...(comments ? mapCommentCsv(fs.readFileSync(path.resolve(comments), "utf8"), collectedAt) : []),
  ...(jsonFile ? mapCollectResult(JSON.parse(fs.readFileSync(path.resolve(jsonFile), "utf8")) as CollectResult, collectedAt) : []),
]);

const document = {
  schemaVersion: IMPORT_SCHEMA_VERSION,
  generatedAt: collectedAt,
  fx: {},
  channels: { groups: [], listings: [] },
  officialPrices: { plans: [], quotes: [] },
  officialApi: { models: [], plans: [] },
  relays: { stations: [], quotes: [] },
  signals,
};

fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, `${JSON.stringify(document, null, 2)}\n`);
console.log(`wrote ${signals.length} signals to ${out}`);
