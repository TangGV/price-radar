import assert from "node:assert/strict";
import test from "node:test";

import { buildCollectedCatalog } from "@/lib/feeds/build";
import type { FxQuote } from "@/lib/types";

import { documentFromRows, rowsFromCollected } from "./rows";

const fx: FxQuote = {
  base: "USD",
  quote: "CNY",
  rate: 7.15,
  asOf: "2026-11-28",
  source: "示例汇率夹具",
  sample: true,
};

test("采集行能拆成来源、商品、报价和历史指纹，额度不写成现金", () => {
  const doc = buildCollectedCatalog({
    generatedAt: "2026-11-30T16:00:00.000Z",
    priceai: {
      snapshot: {
        snapshot_id: "snap",
        generated_at: "2026-11-30T15:27:15.551Z",
        products: [
          {
            id: "chatgpt-plus-recharge",
            slug: "chatgpt-plus-recharge",
            name: "ChatGPT Plus 正价代充",
            platform: "ChatGPT",
            product_type: "订阅/会员",
            top_offers: [
              {
                id: "offer-1",
                source_name: "熊猫卡网",
                title: "Plus 代充",
                price: 106,
                currency: "CNY",
                status: "in_stock",
                url: "https://shop.example.test/plus",
                captured_at: "2026-11-30T15:20:00.000Z",
              },
            ],
          },
        ],
      },
    },
    grandetBoards: [
      {
        scope: { model: "anthropic/claude-opus-5-5", name: "Claude Opus 5.5" },
        official: [
          {
            vendor: "Anthropic",
            sourceUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
            observedAt: "2026-11-21T07:30:14.249Z",
            vendorModel: "claude-opus-5-5",
            currency: "USD",
            unit: "PER_MILLION_TOKENS",
            input: "4",
            output: "20",
          },
        ],
        boards: [
          {
            unit: "USD_CREDIT",
            rows: [
              {
                sourceId: "relay.example.test",
                plan: "额度",
                unit: "USD_CREDIT",
                input: "0.28",
                output: "1.4",
                observedAt: "2026-11-21T07:00:00.000Z",
                sourceUrl: "https://relay.example.test/",
              },
            ],
          },
        ],
      },
    ],
  });
  const rows = rowsFromCollected(doc, fx);
  assert.equal(rows.listings.length, 1);
  assert.equal(rows.listings[0]?.priceCny, 106);
  assert.equal(rows.listings[0]?.sourceId, "priceai");
  assert.equal(rows.fx.sample, true);
  const credit = rows.quotes.find((row) => row.quoteKind === "usd_credit");
  const cash = rows.quotes.find((row) => row.priceLayer === "official_cash");
  assert.ok(credit);
  assert.equal(credit?.currency, null);
  assert.equal(credit?.unit, "usd_credit");
  assert.equal((credit?.payload as { blendedRatio?: number | null }).blendedRatio ?? null, null);
  assert.ok(cash);
  assert.equal(cash?.currency, "USD");
  assert.notEqual(credit?.fingerprint, cash?.fingerprint);
  const roundTrip = documentFromRows({
    generatedAt: doc.generatedAt,
    attributions: doc.attributions,
    sources: rows.sources,
    products: rows.products,
    listings: rows.listings,
    quotes: rows.quotes,
  });
  assert.equal(roundTrip.channels.listings[0]?.priceCny, 106);
  assert.equal(roundTrip.relays.quotes[0]?.quoteKind, "usd_credit");
  assert.equal(roundTrip.officialApi.models[0]?.inputPerMTok?.amount, 4);
});
