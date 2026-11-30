import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { ApiError } from "./http";
import { ImportedPriceDataSource, resetImportedSourceCache } from "./imported-source";
import { mapTopicCsv } from "./map-lead-scraper";

const collectedAt = "2026-11-30T11:00:00.000Z";

function writeImport(name: string, body: unknown): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "price-radar-import-"));
  const file = path.join(dir, name);
  fs.writeFileSync(file, JSON.stringify(body));
  resetImportedSourceCache();
  return file;
}

function signalsOnly() {
  const topics = mapTopicCsv(
    fs.readFileSync(path.join(process.cwd(), "src/lib/fixtures/lead-scraper/topics.csv"), "utf8"),
    collectedAt,
  );
  return {
    schemaVersion: "1.1.0",
    generatedAt: collectedAt,
    fx: {},
    channels: { groups: [], listings: [] },
    officialPrices: { plans: [], quotes: [] },
    officialApi: { models: [], plans: [] },
    relays: { stations: [], quotes: [] },
    signals: topics,
  };
}

test("空价格模块退回夹具并保持 SAMPLE，线索不进入官方价或最低价", async () => {
  const source = new ImportedPriceDataSource(writeImport("signals.json", signalsOnly()));
  const meta = await source.getMeta();
  assert.equal(meta.sample, true);
  assert.equal(meta.modules.channels.mode, "mock");
  assert.equal(meta.modules.channels.sample, true);
  assert.equal(meta.modules.officialPrices.sample, true);
  assert.equal(meta.modules.officialApi.sample, true);
  assert.equal(meta.modules.relays.sample, true);
  assert.equal(meta.modules.signals.mode, "imported");
  assert.ok(meta.modules.signals.count >= 2);

  const groups = await source.listChannelGroups({
    shopKinds: ["platform"],
    includeOos: false,
    includeStale: false,
    sort: "price",
    page: 1,
    pageSize: 20,
    compareKey: "chatgpt-plus",
  });
  const recharge = groups.items.find((item) => item.id === "cg-plus-recharge");
  assert.equal(recharge?.lowest?.listingId, "cl-shandeng");
  assert.equal(recharge?.lowest?.priceCny, 99);
  assert.equal(recharge?.sample, true);

  const signals = await source.listSignals({ page: 1, pageSize: 20 });
  assert.ok(signals.items.some((item) => item.extracted?.priceCny === 30));
  const signalIds = new Set(signals.items.map((item) => item.id));

  const quotes = await source.listOfficialQuotes("op-chatgpt-plus");
  assert.equal(quotes.some((quote) => signalIds.has(quote.id)), false);
  assert.equal(quotes.every((quote) => quote.sample), true);

  const board = await source.compare("chatgpt-plus", false);
  assert.equal(board.sample, true);
  assert.equal(board.official.sample, true);
  assert.equal(board.official.item?.regionName, "菲律宾");
  assert.equal(board.reliable.item?.listingId, "cl-beian");
  assert.equal(signalIds.has(board.reliable.item?.listingId ?? ""), false);
  assert.equal(signalIds.has(board.anyChannel.item?.listingId ?? ""), false);
  assert.equal(board.anyChannel.priceCny, 36);
});

test("非示例的卡网导入会被采用，但其他模块仍是夹具时 meta.sample 保持 true", async () => {
  const updatedAt = new Date().toISOString();
  const file = writeImport("channels.json", {
    schemaVersion: "1.1.0",
    generatedAt: updatedAt,
    channels: {
      groups: [
        {
          id: "cg-live",
          compareKey: "chatgpt-plus",
          platform: "chatgpt",
          name: "授权目录",
          subtitle: "测试用授权记录",
          tags: ["代充"],
        },
      ],
      listings: [
        {
          id: "cl-live",
          groupId: "cg-live",
          shopName: "授权店",
          platformName: "授权平台",
          shopKind: "platform",
          productTitle: "Plus 代充",
          priceCny: 12,
          stock: "in_stock",
          updatedAt,
          purchaseUrl: "https://shop.example.test/plus",
          deliveryType: "recharge",
          warrantyKeywords: ["掉订阅"],
          warrantyScope: "subscription",
          warrantyDays: 7,
          sample: false,
          provenance: {
            kind: "manual",
            sourceSite: "partner-feed",
            sourceUrl: "https://shop.example.test/plus",
            collectedAt: updatedAt,
            confidence: "high",
          },
        },
      ],
    },
    signals: [],
  });
  const source = new ImportedPriceDataSource(file);
  const meta = await source.getMeta();
  assert.equal(meta.modules.channels.sample, false);
  assert.equal(meta.modules.channels.mode, "imported");
  assert.equal(meta.modules.officialPrices.sample, true);
  assert.equal(meta.sample, true);

  const groups = await source.listChannelGroups({
    shopKinds: ["platform"],
    includeOos: false,
    includeStale: false,
    sort: "price",
    page: 1,
    pageSize: 20,
    compareKey: "chatgpt-plus",
  });
  assert.equal(groups.items[0]?.lowest?.listingId, "cl-live");
  assert.equal(groups.items[0]?.lowest?.priceCny, 12);
  assert.equal(groups.items[0]?.sample, false);

  const board = await source.compare("chatgpt-plus", false);
  assert.equal(board.sample, true);
  assert.equal(board.official.sample, true);
  assert.equal(board.official.item?.regionName, "菲律宾");
  assert.equal(board.reliable.sample, false);
  assert.equal(board.reliable.item?.listingId, "cl-live");
});

test("四个价格模块和具名汇率都是非示例时，meta.sample 才为 false", async () => {
  const updatedAt = new Date().toISOString();
  const provenance = { kind: "official" as const, sourceSite: "vendor-page", collectedAt: updatedAt, confidence: "high" as const };
  const file = writeImport("full.json", {
    schemaVersion: "1.1.0",
    generatedAt: updatedAt,
    fx: { base: "USD", quote: "CNY", rate: 7.2, asOf: "2026-11-30", source: "公开参考汇率", sample: false, provenance },
    channels: {
      groups: [{ id: "cg-live", compareKey: "chatgpt-plus", platform: "chatgpt", name: "授权目录", subtitle: "", tags: [] }],
      listings: [
        {
          id: "cl-live",
          groupId: "cg-live",
          shopName: "授权店",
          platformName: "授权平台",
          shopKind: "platform",
          productTitle: "Plus 代充",
          priceCny: 80,
          stock: "in_stock",
          updatedAt,
          purchaseUrl: "https://shop.example.test/plus",
          deliveryType: "recharge",
          warrantyKeywords: [],
          warrantyScope: "subscription",
          warrantyDays: 7,
          sample: false,
          provenance,
        },
      ],
    },
    officialPrices: {
      plans: [
        {
          id: "op-live",
          compareKey: "chatgpt-plus",
          product: "chatgpt",
          vendor: "OpenAI",
          name: "Plus",
          cycle: "monthly",
          usBaselineUsd: 20,
          sourceUrl: "https://official.example.test/plus",
          sample: false,
          provenance,
        },
      ],
      quotes: [
        {
          id: "oq-live",
          planId: "op-live",
          regionCode: "US",
          regionName: "美国",
          channel: "official_site",
          localAmount: 20,
          localCurrency: "USD",
          usdAmount: 20,
          barriers: [],
          updatedAt,
          sourceUrl: "https://official.example.test/plus",
          eligible: true,
          note: "",
          sample: false,
          provenance,
        },
      ],
    },
    officialApi: {
      models: [
        {
          id: "om-live",
          vendor: "OpenAI",
          family: "gpt",
          model: "gpt-test",
          inputPerMTok: { amount: 2, currency: "USD" },
          outputPerMTok: { amount: 8, currency: "USD" },
          cacheReadPerMTok: null,
          cacheWritePerMTok: null,
          cacheDisclosed: false,
          updatedAt,
          sourceUrl: "https://official.example.test/api",
          notes: "",
          sample: false,
          provenance,
        },
      ],
      plans: [],
    },
    relays: {
      stations: [
        {
          id: "rs-live",
          name: "授权中转",
          software: "new-api",
          url: "https://relay.example.test",
          minTopupCny: 10,
          refundPolicy: "7 天",
          balanceExpiry: null,
          sample: false,
          provenance,
        },
      ],
      quotes: [
        {
          id: "rq-live",
          relayId: "rs-live",
          groupName: "默认",
          modelFamily: "gpt",
          modelName: "gpt-test",
          topupRatio: 1,
          modelRatio: 1,
          ratioBasis: "official_usd",
          cacheReadRatio: null,
          cacheWriteRatio: null,
          cacheDisclosed: true,
          upstream: "official_relay",
          availability7d: 0.99,
          sampleSize7d: 40,
          updatedAt,
          checkedAt: updatedAt,
          sample: false,
          provenance,
        },
      ],
    },
    signals: [],
  });
  const source = new ImportedPriceDataSource(file);
  const meta = await source.getMeta();
  assert.equal(meta.sample, false);
  assert.equal(meta.fx.sample, false);
  assert.equal(meta.modules.channels.sample, false);
  assert.equal(meta.modules.officialPrices.sample, false);
  assert.equal(meta.modules.officialApi.sample, false);
  assert.equal(meta.modules.relays.sample, false);
  const board = await source.compare("chatgpt-plus", false);
  assert.equal(board.sample, false);
  assert.equal(board.official.sample, false);
  assert.equal(board.official.item?.regionName, "美国");
  const snapshot = await source.exportSnapshot();
  assert.equal(snapshot.sample, false);
});

test("导入文件缺失时直接报错，不把夹具当成官方价", () => {
  resetImportedSourceCache();
  assert.throws(() => new ImportedPriceDataSource(path.join(os.tmpdir(), "price-radar-missing", "nope.json")), ApiError);
});
