import assert from "node:assert/strict";
import test from "node:test";

import { loadChannelGroups, loadCompareBoard, loadMeta, loadOfficialModels, loadRelayQuotes } from "./server-catalog";

/**
 * Regression guard for the production bug where pages only shipped a PPR shell and
 * never rendered catalog rows: the server payload must be non-empty under `public`.
 */
test("server catalog loaders return collected rows, not an empty shell", async () => {
  const previous = process.env.PRICE_DATA_SOURCE;
  process.env.PRICE_DATA_SOURCE = "public";
  try {
    const [meta, groups, board, models, quotes] = await Promise.all([
      loadMeta(),
      loadChannelGroups(),
      loadCompareBoard("chatgpt-plus"),
      loadOfficialModels(),
      loadRelayQuotes(),
    ]);
    assert.equal(meta.modules.channels.mode, "collected");
    assert.ok(groups.items.length > 0, "channel groups must be server-renderable");
    assert.ok(models.items.length > 0, "API models must be server-renderable");
    assert.ok(quotes.items.length > 0, "relay quotes must be server-renderable");
    assert.equal(board.official.item, null, "no qualified official subscription price");
    assert.ok(board.anyChannel.priceCny != null, "collected card-shop row should reach the board");
    assert.equal(board.sample, false);
  } finally {
    if (previous == null) delete process.env.PRICE_DATA_SOURCE;
    else process.env.PRICE_DATA_SOURCE = previous;
  }
});
