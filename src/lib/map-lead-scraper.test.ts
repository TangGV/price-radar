import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import { mapCollectResult, mapCommentCsv, mapTopicCsv } from "./map-lead-scraper";
import { vpsKeywordHits } from "./signals";
import { pickLowest } from "./pricing";
import type { ChannelListing } from "./types";

const collectedAt = "2026-11-30T11:45:00.000Z";
const fixtureDir = path.join(process.cwd(), "src/lib/fixtures/lead-scraper");

function listing(partial: Partial<ChannelListing> & Pick<ChannelListing, "id" | "priceCny">): ChannelListing {
  return {
    groupId: "g",
    groupName: "组",
    compareKey: "chatgpt-plus",
    platform: "chatgpt",
    shopName: partial.id,
    platformName: "平台",
    shopKind: "platform",
    productTitle: partial.id,
    stock: "in_stock",
    updatedAt: "2026-11-30T11:00:00.000Z",
    purchaseUrl: "https://shop.example.test/item",
    deliveryType: "recharge",
    warrantyKeywords: [],
    warrantyScope: "subscription",
    warrantyDays: 7,
    freshness: "fresh",
    sample: false,
    ...partial,
  };
}

test("lead-scraper CSV 和 CollectResult 映射成低置信线索，并丢掉纯 VPS", () => {
  const topics = mapTopicCsv(`\uFEFF${fs.readFileSync(path.join(fixtureDir, "topics.csv"), "utf8")}`, collectedAt);
  const comments = mapCommentCsv(fs.readFileSync(path.join(fixtureDir, "comments.csv"), "utf8"), collectedAt);
  const fromJson = mapCollectResult(JSON.parse(fs.readFileSync(path.join(fixtureDir, "collect-result.json"), "utf8")));

  const nodeseek = topics.find((item) => item.sourceSite === "nodeseek" && item.title.includes("Claude"));
  assert.ok(nodeseek);
  assert.equal(nodeseek.sourceUrl, "https://www.nodeseek.com/post-42-1");
  assert.equal(nodeseek.confidence, "low");
  assert.equal(nodeseek.sample, false);
  assert.equal(nodeseek.provenance.kind, "collected");
  assert.equal(nodeseek.moduleHint, "channels");
  assert.equal(nodeseek.extracted?.priceCny, 30);
  assert.equal(nodeseek.collectedAt, collectedAt);

  assert.ok(topics.some((item) => item.sourceSite === "linux.do" && item.title.includes("ChatGPT Plus")));
  assert.equal(topics.some((item) => item.title.includes("VPS")), false);
  assert.ok(vpsKeywordHits("便宜 VPS 小鸡").includes("vps"));
  assert.equal(vpsKeywordHits("Claude 拼车").length, 0);
  assert.equal(topics.some((item) => item.title.includes("天气")), false);

  assert.equal(comments.length, 1);
  assert.equal(comments[0]?.recordType, "comment");
  assert.equal(comments[0]?.sourceSite, "v2ex");
  assert.match(comments[0]?.id ?? "", /#3$/);

  assert.equal(fromJson.length, 1);
  assert.equal(fromJson[0]?.sourceSite, "linux.do");
  assert.equal(fromJson[0]?.moduleHint, "api-transit");
  assert.equal(fromJson[0]?.confidence, "low");
  assert.equal(fromJson[0]?.collectedAt, "2026-11-30T04:00:00.000Z");
});

test("论坛线索即使抽到更低的口头价，也不能成为最低价赢家", () => {
  const topics = mapTopicCsv(fs.readFileSync(path.join(fixtureDir, "topics.csv"), "utf8"), collectedAt);
  const rumor = topics.find((item) => item.extracted?.priceCny === 30);
  assert.ok(rumor);
  const picked = pickLowest(
    [listing({ id: "real-feed", priceCny: 100 })],
    { shopKinds: ["platform"], includeOos: false, includeStale: false },
  );
  assert.equal(picked.winner?.id, "real-feed");
  assert.equal(picked.winner?.priceCny, 100);
  assert.notEqual(picked.winner?.id, rumor.id);
  assert.equal(picked.excluded.some((item) => item.listingId === rumor.id), false);
});
