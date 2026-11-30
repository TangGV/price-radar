import assert from "node:assert/strict";
import test from "node:test";

import {
  blendedRatio,
  disclosureOf,
  estimateMonthlyCost,
  freshnessOf,
  pickLowest,
  pickOfficialQuote,
  qualityTier,
} from "./pricing";
import type { ChannelListing, OfficialQuote, TokenRate } from "./types";

const now = new Date("2026-11-30T00:00:00.000Z");
const policy = { freshWithinHours: 12, staleAfterHours: 48 };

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
    updatedAt: "2026-11-29T20:00:00.000Z",
    purchaseUrl: "https://example.com",
    deliveryType: "recharge",
    warrantyKeywords: [],
    warrantyScope: "subscription",
    warrantyDays: 30,
    freshness: "fresh",
    sample: true,
    ...partial,
  };
}

test("缺货和过期的低价不能当最低价", () => {
  const picked = pickLowest(
    [
      listing({ id: "oos", priceCny: 10, stock: "out_of_stock" }),
      listing({ id: "stale", priceCny: 20, freshness: "stale" }),
      listing({ id: "ok", priceCny: 30 }),
    ],
    { shopKinds: ["platform"], includeOos: false, includeStale: false },
  );
  assert.equal(picked.winner?.id, "ok");
  assert.deepEqual(picked.excluded.map((item) => item.listingId), ["oos", "stale"]);
});

test("研究模式可以让缺货价获胜", () => {
  const picked = pickLowest(
    [listing({ id: "oos", priceCny: 10, stock: "out_of_stock" }), listing({ id: "ok", priceCny: 30 })],
    { shopKinds: ["platform"], includeOos: true, includeStale: false },
  );
  assert.equal(picked.winner?.id, "oos");
});

test("可靠渠道排除成品号、自建站和只保首登", () => {
  const picked = pickLowest(
    [
      listing({ id: "finished", priceCny: 36, deliveryType: "finished_account", warrantyScope: "first_login" }),
      listing({ id: "self", priceCny: 50, shopKind: "self_hosted" }),
      listing({ id: "first", priceCny: 60, warrantyScope: "first_login" }),
      listing({ id: "ok", priceCny: 139 }),
    ],
    { shopKinds: ["platform"], includeOos: false, includeStale: false, deliveryTypes: ["recharge", "cdk"], warranty: "substantive" },
  );
  assert.equal(picked.winner?.id, "ok");
});

test("综合倍率缺充值倍率时不能算出来", () => {
  assert.equal(blendedRatio(null, 0.05), null);
  assert.equal(blendedRatio(0.1, 0.8), 0.08);
});

test("未披露字段会进入披露分", () => {
  const result = disclosureOf({
    topupRatio: null,
    modelRatio: 0.05,
    upstream: "undisclosed",
    availability7d: 0.99,
    sampleSize7d: 4,
    cacheDisclosed: false,
    refundPolicy: null,
    url: null,
  });
  assert.ok(result.missing.includes("充值倍率"));
  assert.ok(result.missing.includes("上游类型"));
  assert.ok(result.score < 50);
});

test("样本太少不能进优选", () => {
  assert.equal(
    qualityTier({
      freshness: "fresh",
      availability: 0.99,
      sampleSize: 4,
      upstream: "official_relay",
      cacheDisclosed: true,
      disclosureScore: 90,
    }),
    "low_sample",
  );
});

test("官方促销和过期报价不参与最低价", () => {
  const quote = (partial: Partial<OfficialQuote> & Pick<OfficialQuote, "id" | "usdAmount">): OfficialQuote => ({
    planId: "p",
    regionCode: "US",
    regionName: partial.id,
    channel: "official_site",
    localAmount: partial.usdAmount ?? 0,
    localCurrency: "USD",
    barriers: [],
    updatedAt: "2026-11-29T00:00:00.000Z",
    freshness: "fresh",
    sourceUrl: "https://example.com",
    eligible: true,
    note: "",
    sample: true,
    ...partial,
  });
  const picked = pickOfficialQuote(
    [quote({ id: "promo", usdAmount: 8, eligible: false }), quote({ id: "stale", usdAmount: 11, freshness: "stale" }), quote({ id: "ok", usdAmount: 16.4 })],
    false,
  );
  assert.equal(picked.winner?.id, "ok");
});

test("token 月费按官方单价和综合倍率估算", () => {
  const usd = (amount: number): TokenRate => ({ amount, currency: "USD" });
  const estimate = estimateMonthlyCost({
    inputTokens: 1_000_000,
    outputTokens: 0,
    calls: 1,
    cacheHitRate: 0,
    officialInput: usd(3),
    officialOutput: usd(15),
    officialCacheRead: usd(0.3),
    officialCacheWrite: usd(3.75),
    cacheDisclosed: true,
    usdCny: 7,
    relay: {
      topupRatio: 1,
      modelRatio: 0.2,
      blendedRatio: 0.2,
      cacheReadRatio: 0.1,
      cacheWriteRatio: 1.25,
      cacheDisclosed: true,
      ratioBasis: "official_usd",
    },
  });
  assert.equal(estimate.officialUsd, 3);
  assert.equal(estimate.relayCny, 0.6);
});

test("新鲜度分界", () => {
  assert.equal(freshnessOf("2026-11-29T20:00:00.000Z", now, policy), "fresh");
  assert.equal(freshnessOf("2026-11-29T00:00:00.000Z", now, policy), "aging");
  assert.equal(freshnessOf("2026-11-27T00:00:00.000Z", now, policy), "stale");
  assert.equal(freshnessOf(null, now, policy), "unknown");
});
