import assert from "node:assert/strict";
import test from "node:test";

import { CatalogPriceDataSource } from "../catalog-source";
import { documentToCatalog } from "../collected-source";
import { buildCollectedCatalog } from "./build";
import { mapGrandetBoard } from "./map-grandet";
import { mapLlmPricing } from "./map-llmpricing";
import { mapPriceAiSnapshot } from "./map-priceai";
import { mapZicqRankings } from "./map-zicq";
import { phase2Status } from "./phase2";

const now = new Date("2026-11-30T16:00:00.000Z");

test("PriceAI 只进卡网，丢掉非 AI 商品和无效价", () => {
  const mapped = mapPriceAiSnapshot(
    {
      snapshot_id: "snap",
      generated_at: "2026-11-30T15:27:15.551Z",
      snapshot_url: "https://data.priceai.cc/v1/snapshots/snap.json",
      products: [
        {
          id: "chatgpt-plus-recharge",
          slug: "chatgpt-plus-recharge",
          name: "ChatGPT Plus 正价代充",
          platform: "ChatGPT",
          product_type: "订阅/会员",
          summary: "代充",
          top_offers: [
            {
              id: "offer-1",
              source_name: "示例货源",
              source_store_name: "熊猫卡网",
              title: "Plus 代充",
              price: 106,
              currency: "CNY",
              status: "in_stock",
              url: "https://shop.example.test/plus",
              captured_at: "2026-11-30T15:14:41.611Z",
            },
            {
              id: "zero",
              source_name: "空价",
              title: "无效",
              price: 0,
              currency: "CNY",
              status: "in_stock",
              url: "https://shop.example.test/zero",
            },
          ],
        },
        {
          id: "chatgpt-plus",
          slug: "chatgpt-plus",
          name: "ChatGPT Plus 试用订阅",
          platform: "ChatGPT",
          product_type: "订阅/会员",
          top_offers: [
            {
              id: "trial",
              source_name: "试用店",
              title: "试用",
              price: 6.17,
              currency: "CNY",
              status: "low_stock",
              url: "https://shop.example.test/trial",
              captured_at: "2026-11-30T15:00:00.000Z",
            },
          ],
        },
        {
          id: "virtual-card",
          slug: "virtual-card",
          name: "虚拟卡",
          platform: "其他",
          product_type: "虚拟卡",
          top_offers: [
            {
              id: "card",
              source_name: "卡店",
              title: "虚拟卡",
              price: 10,
              currency: "CNY",
              status: "in_stock",
              url: "https://shop.example.test/card",
            },
          ],
        },
        {
          id: "windsurf-account",
          slug: "windsurf-account",
          name: "Windsurf 账号",
          platform: "其他",
          product_type: "工具账号",
          lowest_price: 0,
          top_offers: [],
        },
      ],
    },
    now.toISOString(),
  );
  assert.equal(mapped.groups.length, 2);
  assert.equal(mapped.listings.length, 2);
  assert.equal(mapped.groups[0]?.compareKey, "chatgpt-plus");
  assert.notEqual(mapped.groups[1]?.compareKey, "chatgpt-plus");
  assert.equal(mapped.listings[0]?.sample, false);
  assert.equal(mapped.listings[0]?.priceCny, 106);
  assert.equal(mapped.listings[0]?.provenance?.sourceSite, "priceai.cc");
  assert.match(mapped.listings[1]?.productTitle ?? "", /低库存/);
  assert.equal(mapped.listings.every((item) => item.purchaseUrl.includes("example.com")), false);
});

test("llmpricing 官方现金价和最低渠道价不合并", () => {
  const mapped = mapLlmPricing(
    {
      meta: { syncedAt: "2026-11-30T10:59:43.267Z" },
      models: [
        {
          id: "anthropic/claude-opus-5-5",
          name: "Claude Opus 5.5",
          lab: "anthropic",
          url: "https://llmpricing.dev/m/anthropic/claude-opus-5-5/",
          official: { provider: "anthropic", input: 4, output: 20, cacheRead: 0.2 },
          cheapest: { provider: "apiko", input: 0.8999, output: 4.4996, cacheRead: 0.1 },
        },
      ],
    },
    { providers: [{ id: "anthropic", name: "Anthropic", tier: "lab" }, { id: "apiko", name: "Apiko", tier: "gateway" }] },
    now.toISOString(),
  );
  assert.equal(mapped.models.length, 1);
  assert.equal(mapped.models[0]?.priceLayer, "official_cash");
  assert.equal(mapped.models[0]?.inputPerMTok?.amount, 4);
  assert.equal(mapped.models[0]?.sample, false);
  assert.equal(mapped.quotes.length, 1);
  assert.equal(mapped.quotes[0]?.quoteKind, "channel_usd_per_mtok");
  assert.equal(mapped.quotes[0]?.blendedRatio, null);
  assert.equal(mapped.quotes[0]?.inputQuote?.unit, "usd_per_mtok");
  assert.equal(mapped.quotes[0]?.inputQuote?.amount, 0.8999);
  assert.notEqual(mapped.models[0]?.inputPerMTok?.amount, mapped.quotes[0]?.inputQuote?.amount);
});

test("ZICQ 丢掉哨兵价，并标明 OpenRouter 同步", () => {
  const models = mapZicqRankings(
    {
      source: "openrouter.ai/api/v1/models",
      updatedAt: "2026-11-30T15:15:54Z",
      items: [
        { slug: "google/gemini-4-neon", modelName: "Google: Gemini 4 Neon", provider: "Google", pricePrompt: 3, priceCompletion: 15, priceCacheRead: 0.15 },
        { slug: "openrouter/auto", modelName: "OpenRouter Auto Router", provider: "OpenRouter", pricePrompt: -1000000, priceCompletion: -1000000 },
      ],
    },
    now.toISOString(),
  );
  assert.equal(models.length, 1);
  assert.equal(models[0]?.priceLayer, "openrouter_sync");
  assert.match(models[0]?.notes ?? "", /OpenRouter 同步价/);
  assert.equal(models[0]?.inputPerMTok?.amount, 3);
});

test("Grandet 额度不进官方现金价，也不写成综合倍率", () => {
  const mapped = mapGrandetBoard(
    {
      evaluatedAt: "2026-11-30T15:36:46.461Z",
      scope: { model: "anthropic/claude-opus-5-5", name: "Claude Opus 5.5" },
      official: [
        {
          vendor: "Anthropic",
          providerCategory: "OFFICIAL",
          sourceId: "platform.claude.com",
          sourceUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
          observedAt: "2026-11-21T07:30:14.249Z",
          vendorModel: "claude-opus-5-5",
          currency: "USD",
          unit: "PER_MILLION_TOKENS",
          input: "4",
          output: "20",
          cacheRead: "0.20",
          cacheWrite: "5",
          comparisonEligible: true,
          freshness: "FRESH",
        },
      ],
      listings: {
        inference: [
          {
            vendor: "DeepInfra",
            providerCategory: "INFERENCE",
            sourceId: "deepinfra.com",
            sourceUrl: "https://deepinfra.com/pricing",
            observedAt: "2026-11-21T07:30:25.927Z",
            vendorModel: "anthropic/claude-opus-5-5",
            currency: "USD",
            unit: "PER_MILLION_TOKENS",
            input: "4.00",
            output: "20.00",
          },
        ],
      },
      boards: [
        {
          unit: "USD_CREDIT",
          basis: "LISTED_CREDIT",
          rows: [
            {
              rank: 1,
              sourceId: "api-top.com",
              operator: "api-top.com",
              plan: "CC福利",
              unit: "USD_CREDIT",
              input: "0.28",
              output: "1.4",
              observedAt: "2026-11-21T07:04:30.665Z",
              freshness: "FRESH",
              sourceUrl: "https://api-top.com/",
              modelName: "claude-opus-5-5",
            },
          ],
        },
      ],
    },
    now.toISOString(),
  );
  assert.equal(mapped.models.length, 2);
  assert.ok(mapped.models.every((model) => model.priceLayer === "official_cash" || model.priceLayer === "inference_cash"));
  assert.equal(mapped.quotes.length, 1);
  assert.equal(mapped.quotes[0]?.quoteKind, "usd_credit");
  assert.equal(mapped.quotes[0]?.inputQuote?.unit, "usd_credit");
  assert.equal(mapped.quotes[0]?.blendedRatio, null);
  assert.equal(mapped.quotes[0]?.topupRatio, null);
  assert.match(mapped.quotes[0]?.provenance?.note ?? "", /不是现金/);
});

test("同一模型在不同来源各留一行", () => {
  const doc = buildCollectedCatalog({
    generatedAt: now.toISOString(),
    llmpricing: {
      models: {
        meta: { syncedAt: "2026-11-30T10:59:43.267Z" },
        models: [{ id: "anthropic/claude-opus-5-5", name: "Claude Opus 5.5", official: { provider: "anthropic", input: 4, output: 20 } }],
      },
      providers: null,
    },
    zicq: {
      updatedAt: "2026-11-30T15:15:54Z",
      items: [{ slug: "anthropic/claude-opus-5-5", modelName: "Claude Opus 5.5", provider: "Anthropic", pricePrompt: 4.2, priceCompletion: 21 }],
    },
  });
  const rows = doc.officialApi.models.filter((model) => model.model === "Claude Opus 5.5");
  assert.equal(rows.length, 2);
  assert.deepEqual(rows.map((row) => row.priceLayer).sort(), ["official_cash", "openrouter_sync"]);
  assert.notEqual(rows[0]?.id, rows[1]?.id);
  assert.equal(doc.channels.groups.length, 0);
  assert.equal(phase2Status().every((item) => item.status === "deferred"), true);
});

test("公开目录不回退示例官方月费，额度行不能当综合倍率", () => {
  const doc = buildCollectedCatalog({
    generatedAt: "2026-11-30T15:40:00.000Z",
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
                captured_at: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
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
            unit: "CNY_CREDIT",
            rows: [
              {
                sourceId: "relay.example.test",
                plan: "外模",
                unit: "CNY_CREDIT",
                input: "0.56",
                output: "2.8",
                observedAt: "2026-11-21T07:00:00.000Z",
                sourceUrl: "https://relay.example.test/",
              },
            ],
          },
        ],
      },
    ],
  });
  const poisoned = structuredClone(doc);
  poisoned.channels.listings.push({
    ...poisoned.channels.listings[0]!,
    id: "fake-fixture",
    sample: true,
    purchaseUrl: "https://example.com/sample",
    priceCny: 1,
  });
  poisoned.relays.quotes[0]!.blendedRatio = 0.01;
  const source = new CatalogPriceDataSource((at) => documentToCatalog(poisoned, at));
  return source.listOfficialPlans({ includeStale: true, sort: "price", page: 1, pageSize: 20 }).then(async (plans) => {
    assert.equal(plans.total, 0);
    const meta = await source.getMeta();
    assert.equal(meta.modules.officialPrices.mode, "empty");
    assert.equal(meta.modules.channels.mode, "collected");
    assert.equal(meta.modules.channels.sample, false);
    assert.equal(meta.sample, true);
    assert.equal(meta.fx.sample, true);
    const groups = await source.listChannelGroups({
      shopKinds: ["platform"],
      includeOos: false,
      includeStale: false,
      sort: "price",
      page: 1,
      pageSize: 20,
      compareKey: "chatgpt-plus",
    });
    assert.equal(groups.items[0]?.lowest?.priceCny, 106);
    assert.equal(groups.items[0]?.sample, false);
    assert.equal(groups.items.some((item) => item.id === "fake-fixture"), false);
    const quotes = await source.listRelayQuotes({ includeStale: true, sort: "blended", page: 1, pageSize: 20 });
    assert.equal(quotes.items[0]?.quoteKind, "cny_credit");
    assert.equal(quotes.items[0]?.blendedRatio, null);
    assert.equal(quotes.items[0]?.inputQuote?.unit, "cny_credit");
    const board = await source.compare("chatgpt-plus", false);
    assert.equal(board.official.item, null);
    assert.equal(board.official.priceCny, null);
    assert.equal(board.anyChannel.priceCny, 106);
    assert.equal(board.anyChannel.sample, false);
    assert.equal(board.reliable.item, null);
    const models = await source.listOfficialModels({ page: 1, pageSize: 20 });
    assert.equal(models.total, 1);
    assert.equal(models.items[0]?.sample, false);
    assert.doesNotMatch(models.items[0]?.notes ?? "", /CNY_CREDIT/);
  });
});
