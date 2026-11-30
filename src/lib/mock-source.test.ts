import assert from "node:assert/strict";
import test from "node:test";

import { MockPriceDataSource } from "./mock-source";

test("ChatGPT Plus 示例：有货最低价、可靠渠道和任意渠道不是同一个数", async () => {
  const source = new MockPriceDataSource();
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
  const finished = groups.items.find((item) => item.id === "cg-plus-finished");
  assert.equal(recharge?.lowest?.listingId, "cl-shandeng");
  assert.equal(recharge?.lowest?.priceCny, 99);
  assert.equal(recharge?.warrantyLowest?.listingId, "cl-beian");
  assert.equal(recharge?.lowestWarrantyWeak, true);
  assert.equal(recharge?.selfHostedCheaperHidden, false);
  assert.ok(recharge?.cheaperExcluded.some((item) => item.listingId === "cl-kongcang"));
  assert.ok(recharge?.cheaperExcluded.some((item) => item.listingId === "cl-jiuzhan"));
  assert.equal(finished?.lowest?.priceCny, 36);

  const board = await source.compare("chatgpt-plus", false);
  assert.equal(board.official.item?.regionName, "菲律宾");
  assert.equal(board.official.priceUsd, 16.4);
  assert.equal(board.reliable.item?.listingId, "cl-beian");
  assert.equal(board.reliable.priceCny, 139);
  assert.equal(board.anyChannel.item?.listingId, "cl-ripao");
  assert.equal(board.anyChannel.priceCny, 36);
  assert.ok(board.excludedCheaper.some((item) => item.listingId === "cl-kongpin"));
});

test("Grok 没有新鲜有货价时最低价为空", async () => {
  const source = new MockPriceDataSource();
  const groups = await source.listChannelGroups({
    shopKinds: ["platform"],
    includeOos: false,
    includeStale: false,
    sort: "price",
    page: 1,
    pageSize: 20,
    platform: ["grok"],
  });
  assert.equal(groups.items[0]?.lowest, null);
  assert.ok(groups.items[0]?.cheaperExcluded.length);
});

test("雾隐站没有充值倍率，综合倍率为空", async () => {
  const source = new MockPriceDataSource();
  const quotes = await source.listRelayQuotes({
    includeStale: true,
    sort: "blended",
    page: 1,
    pageSize: 50,
    q: "雾隐",
  });
  assert.equal(quotes.items[0]?.blendedRatio, null);
  assert.equal(quotes.items[0]?.tier, "low_sample");
  assert.ok(quotes.items[0]?.missingFields.includes("充值倍率"));
});
