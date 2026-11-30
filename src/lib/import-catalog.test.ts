import assert from "node:assert/strict";
import test from "node:test";

import { ImportError, validateImportDocument } from "./import-catalog";

const now = new Date("2026-11-30T12:00:00.000Z");

test("example.com 不能带着 sample:false 混进真实报价", () => {
  assert.throws(
    () =>
      validateImportDocument(
        {
          schemaVersion: "1.1.0",
          generatedAt: now.toISOString(),
          channels: {
            groups: [
              { id: "g", compareKey: "chatgpt-plus", platform: "chatgpt", name: "组", subtitle: "", tags: [] },
            ],
            listings: [
              {
                id: "bad",
                groupId: "g",
                shopName: "示例店",
                platformName: "示例",
                shopKind: "platform",
                productTitle: "Plus",
                priceCny: 1,
                stock: "in_stock",
                updatedAt: now.toISOString(),
                purchaseUrl: "https://shop.example.com/plus",
                deliveryType: "recharge",
                warrantyKeywords: [],
                warrantyScope: "subscription",
                warrantyDays: 1,
                sample: false,
                provenance: { kind: "official", sourceSite: "fixture", collectedAt: now.toISOString(), confidence: "high" },
              },
            ],
          },
        },
        now,
      ),
    ImportError,
  );
});

test("同一模块不能一半夹具一半真实数据", () => {
  assert.throws(
    () =>
      validateImportDocument(
        {
          schemaVersion: "1.0.0",
          officialApi: {
            models: [
              {
                id: "m1",
                vendor: "OpenAI",
                family: "gpt",
                model: "demo",
                inputPerMTok: { amount: 1, currency: "USD" },
                outputPerMTok: null,
                cacheReadPerMTok: null,
                cacheWritePerMTok: null,
                cacheDisclosed: false,
                updatedAt: now.toISOString(),
                sourceUrl: "https://official.example.test/model",
                notes: "",
                sample: false,
                provenance: { kind: "official", collectedAt: now.toISOString(), confidence: "high" },
              },
              {
                id: "m2",
                vendor: "OpenAI",
                family: "gpt",
                model: "sample",
                inputPerMTok: null,
                outputPerMTok: null,
                cacheReadPerMTok: null,
                cacheWritePerMTok: null,
                cacheDisclosed: false,
                updatedAt: now.toISOString(),
                sourceUrl: "https://example.com/model",
                notes: "",
                sample: true,
              },
            ],
          },
        },
        now,
      ),
    /不能混装/,
  );
});
