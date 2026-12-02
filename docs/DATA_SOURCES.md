# 数据源

页面不直接读夹具。它们请求 `/api/v1/*`，Route Handler 再调用 `PriceDataSource`。换真实爬虫或上游 API 时，保持这组类型和路径，就不用改界面。

## 现在的实现

`PRICE_DATA_SOURCE` 默认是 `mock`。`MockPriceDataSource` 读取 `data/fixtures/*.json`。

夹具里的时间是 `ageHours`，意思是「相对这次请求早多少小时」。这样演示里的「2 小时前」不会过几周变成过期，而 `ageHours: 120` 会一直是过期。对外响应只给 ISO 时间，不暴露 `ageHours`。

所有示例响应都有 `sample: true`。店铺、链接和价格是虚构的，`purchaseUrl` 指向 `example.com`。

## 环境变量

| 变量 | 作用 |
| --- | --- |
| `PRICE_DATA_SOURCE` | `mock`（默认）、`public` / `file`、`postgres`，或 `http` |
| `DATABASE_URL` | `postgres` 模式必填。采集时若已设置，会把目录和价格历史写入 PostgreSQL |
| `REDIS_URL` | 可选。只缓存目录，键前缀默认 `aiprice:`。不能代替数据库 |
| `PRICE_COLLECTED_PATH` | `public` / `file` 读取的目录，默认 `data/collected/latest.json` |
| `PRICE_DATA_IMPORT_PATH` | 同上，二选一 |
| `PRICE_DATA_SOURCE_URL` | `http` 模式的上游源，例如 `https://prices.example.com` |
| `PRICE_FRESH_HOURS` | 新鲜阈值，默认 12 |
| `PRICE_STALE_HOURS` | 过期阈值，默认 48 |

`public` 和 `file` 读采集脚本写出的 JSON。文件不存在就报错，不会悄悄退回示例夹具。怎么拉取四条公开 feed，见 [PUBLIC_FEEDS.md](PUBLIC_FEEDS.md)。

`http` 模式不会在进程里再包一层。Route Handler 把同一个路径和查询串代理到 `PRICE_DATA_SOURCE_URL`。上游要返回下面的信封。不要把这个地址指回本站，否则会自己请求自己。

```bash
PRICE_DATA_SOURCE=http PRICE_DATA_SOURCE_URL=https://prices.example.com npm run dev
```

## 进程内适配器

如果真实来源是数据库、爬虫队列或厂商 API，而不是一个已经长得一样的 HTTP 服务，就在 `src/lib/mock-source.ts` 的 `getPriceDataSource()` 里加一个分支，返回实现了 `PriceDataSource` 的类。界面和 Route Handler 继续只依赖这些方法：

- `health` / `getMeta` / `getFx`
- `listChannelGroups` / `listChannelListings`
- `listOfficialPlans` / `listOfficialQuotes`
- `listOfficialModels` / `listCodingPlans`
- `listRelayStations` / `listRelayQuotes`
- `compare` / `getItems` / `search`
- `submitReport` / `exportSnapshot`

最低价、过期和综合倍率请继续调用 `src/lib/pricing.ts`，避免每个适配器各写一套获胜规则。

## 夹具文件

| 文件 | 内容 |
| --- | --- |
| `meta.json` | 来源名称、免责声明、三列对照的商品键 |
| `fx.json` | 唯一的 USD→CNY 汇率、日期和来源说明 |
| `channels.json` | 商品组和单条报价 |
| `official-prices.json` | 官方套餐和地区标价 |
| `official-api.json` | 每百万 token 的价格，以及订阅 / Coding Plan |
| `relays.json` | 中转站和按模型分组的倍率 |

地区价如果要参加最低价，必须自己带 `usdAmount`。当地货币只用于展示。没有美元金额、资格不符或已过期的行会被排除，并在 `cheaperExcluded` 里说明原因。

中转分组要同时有 `topupRatio` 和 `modelRatio` 才有 `blendedRatio`。`ratioBasis` 为 `official_usd` 时，综合倍率表示「多少人民币买官方 1 美元用量」；`official_cny` 表示相对官方人民币价的倍数。不要把两种口径排成一个最低价。

## 新鲜度

`freshnessOf()` 用请求时间和 `PRICE_FRESH_HOURS`、`PRICE_STALE_HOURS`：

- `fresh`：小于新鲜阈值
- `aging`：超过新鲜阈值，但还没过期
- `stale`：达到过期阈值。界面写「过期，不要当成可买价」
- `unknown`：没有时间。默认也不能获胜

卡网默认最低价还要求 `stock === "in_stock"` 且 `shopKind === "platform"`。`includeOos=1` 或 `includeStale=1` 是研究开关，打开后页面会警告这不是可买价。

可靠渠道额外要求交付类型是 `recharge` 或 `cdk`，质保范围是 `subscription` 或 `ban`。

## 举报

`POST /api/v1/reports` 目前把 JSON 追加到 `.data/reports.json`。这个目录已忽略。换成真实源时，把 `submitReport` 改成写入审核队列。它不应该自动下架，也不应该接收密码或登录态。

## 导出

`GET /api/v1/export` 给出一份便于以后入库的 JSON：官方模型的每百万 token 价格，以及中转分组的综合倍率、口径、上游、披露分和 7 日样本。文件头上的 `sample: true` 在真实源里应改成 `false`，并写上真实的 `generatedAt`。

## 信封

`/api/v1/*` 的 JSON 形如：

```json
{
  "schemaVersion": "1.0.0",
  "sample": true,
  "source": "mock",
  "generatedAt": "2026-11-30T00:00:00.000Z",
  "data": {}
}
```

`schemaVersion` 仍是 `1.0.0`。来源、价格层和额度单位是可选字段，旧夹具不填也能读。条目上的 `sample` 是布尔值：示例为 `true`，采集行为 `false`。

`GET /api/v1/meta` 的 `modules` 按模块说明现在是 `mock`、`collected` 还是 `empty`。只要汇率、官方地区月费或任一价格模块仍是示例或空白，`meta.sample` 就是 `true`。某个模块自己的接口可以是 `sample: false`，例如卡网已经换成采集价，而官方地区月费仍是空的。

价格行可以带 `provenance`：`kind`（`sample` / `collected` / `official` / `manual`）、`sourceSite`、`sourceUrl`、`observedAt`、`collectedAt`、`confidence`、`note`。同一模型在不同 feed 里各留一行，用 `priceLayer` 区分 `official_cash`、`inference_cash`、`openrouter_sync`。

中转行的 `quoteKind`：

| 值 | 含义 |
| --- | --- |
| `blended_ratio`（缺省） | 充值倍率 × 模型倍率 |
| `channel_usd_per_mtok` | 最低付费渠道的 USD/1M，不是倍率 |
| `usd_credit` / `cny_credit` | 站内额度，不是现金 |

后三种的 `blendedRatio` 必须是 `null`。不能拿额度和美元现金比谁更便宜。

## 不要做的事

- 不要把示例夹具的数字展示成实时行情。真实源上线前保留 SAMPLE 标记，上线后只在夹具模式显示。
- 不要在缺少充值倍率时编一个综合倍率。
- 不要用全站最低倍率排序来替代按模型分组。
- 不要把网页订阅的月费写进 token 单价。
