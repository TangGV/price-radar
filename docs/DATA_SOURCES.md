# 数据源

页面不直接读夹具。它们请求 `/api/v1/*`，Route Handler 再调用 `PriceDataSource`。换真实爬虫或上游 API 时，保持这组类型和路径，就不用改界面。

## 现在的实现

`PRICE_DATA_SOURCE` 默认是 `mock`。`MockPriceDataSource` 读取 `data/fixtures/*.json`。

夹具里的时间是 `ageHours`，意思是「相对这次请求早多少小时」。这样演示里的「2 小时前」不会过几周变成过期，而 `ageHours: 120` 会一直是过期。对外响应只给 ISO 时间，不暴露 `ageHours`。

所有示例响应都有 `sample: true`。店铺、链接和价格是虚构的，`purchaseUrl` 指向 `example.com`。

## 环境变量

| 变量 | 作用 |
| --- | --- |
| `PRICE_DATA_SOURCE` | `mock`、`file` 或 `http` |
| `PRICE_DATA_IMPORT_PATH` | `file` 模式的 JSON 路径。默认 `data/imported/latest.json` |
| `PRICE_DATA_SOURCE_URL` | `http` 模式的上游源，例如 `https://prices.example.com` |
| `PRICE_FRESH_HOURS` | 新鲜阈值，默认 12 |
| `PRICE_STALE_HOURS` | 过期阈值，默认 48 |

`http` 模式不会在进程里再包一层。Route Handler 把同一个路径和查询串代理到 `PRICE_DATA_SOURCE_URL`。上游要返回本文件后面的信封。不要把这个地址指回本站，否则会自己请求自己。

`file` 模式在进程里读导入 JSON。文件缺失会返回配置错误，不会静默改用夹具再假装那是官方价。某个价格模块缺失、为空，或整段仍是 `sample: true` 时，只回退那一个模块的夹具，并保持该模块 `sample: true`。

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
- `listSignals`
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

## 不要做的事

- 不要把示例夹具的数字展示成实时行情。真实源上线前保留 SAMPLE 标记，上线后只在夹具模式显示。
- 不要在缺少充值倍率时编一个综合倍率。
- 不要用全站最低倍率排序来替代按模型分组。
- 不要把网页订阅的月费写进 token 单价。
- 不要把论坛线索写进官方列，也不要让它赢得默认可买最低价。
- 现有采集项目（lead-scraper、nodeseek-crawler、DC 面板）只产出论坛帖和评论。它们填不了卡网库存、官方地区价、官方 API 单价、中转倍率或汇率。

## 响应信封

HTTP 信封保持 schema `1.0.0`，这样旧的 `http` 上游还能用。`provenance`、`modules` 和 `/api/v1/signals` 都是加上去的字段，旧上游可以不返回它们。

```json
{
  "schemaVersion": "1.0.0",
  "sample": true,
  "source": "mock",
  "generatedAt": "2026-11-30T12:00:00.000Z",
  "data": {}
}
```

`sample` 在信封上是布尔值。价格接口在对应模块仍是夹具时为 `true`。`/api/v1/signals` 固定为 `false`：线索列表要么是空的，要么是采集记录，不会拿夹具价格来充数。

导入文件使用 `1.1.0`（也接受 `1.0.0`）。它不是 HTTP 信封，而是四个价格模块加 `signals` 的一份文档。

## 来源

价格上的 `sample` 现在是布尔值，不再写死成 `true`。每条价格还可以带：

| 字段 | 含义 |
| --- | --- |
| `provenance.kind` | `sample`、`collected`、`official`、`manual` |
| `provenance.sourceSite` | 例如 `nodeseek`、`openai`、`lead-scraper` |
| `provenance.sourceUrl` | 回看链接 |
| `provenance.collector` | 采集器或校对人 |
| `provenance.collectedAt` | ISO 时间 |
| `provenance.confidence` | `low`、`medium`、`high` |
| `provenance.note` | 一句人话 |

`GET /api/v1/meta` 的 `modules` 按模块写 `mock`、`imported` 或 `http`，以及该模块是不是还在用夹具。`meta.sample` 只要还有一个正在展示的价格模块或汇率来自夹具，就必须是 `true`。论坛线索再多，也不能把它改成 `false`。

界面上：夹具是 SAMPLE，论坛采集是「采集·论坛」，官方表是「官方」，人工校对是「人工校对」。过期行仍写「已过期 · 勿当可买价」。

## 导入文档

```json
{
  "schemaVersion": "1.1.0",
  "generatedAt": "2026-11-30T11:45:00.000Z",
  "fx": {},
  "channels": { "groups": [], "listings": [] },
  "officialPrices": { "plans": [], "quotes": [] },
  "officialApi": { "models": [], "plans": [] },
  "relays": { "stations": [], "quotes": [] },
  "signals": []
}
```

价格数组的字段名和夹具一样。导入记录用 `updatedAt` 这种 ISO 时间，不必再写夹具专用的 `ageHours`。新鲜度仍由 `freshnessOf()` 按 `updatedAt` 重算。

一个模块要整段替换夹具，里面的价格记录必须全部是 `sample: false`，并且 `provenance.kind` 是 `official`、`collected` 或 `manual`。`sample: false` 不能配 `example.com` 链接。模块里如果又有示例又有真实记录，整份文件会被拒绝，避免对照板一边夹具一边假装实时。

汇率只在同时有来源名和 `asOf` 时采用。否则继续用夹具汇率。对照板只要官方列、卡网列或汇率还是夹具，`compare.sample` 就是 `true`。官方列不会掺进论坛传闻。

最低价继续只走 `src/lib/pricing.ts`。库存、店铺类型、质保和新鲜度规则不变。

## 论坛线索

`GET /api/v1/signals` 支持 `q`、`site`、`page`、`pageSize`，按发布时间或采集时间从新到旧排。

线索来自 lead-scraper 的主题 CSV（`来源, 分类, 标题, 作者, 链接, 发布时间, 浏览量, 回复数`）、评论 CSV（`来源, 帖子标题, 帖子链接, 楼层, 作者, 内容, 发布时间`）或 `CollectResult` JSON。映射脚本是 `scripts/map-lead-scraper.ts`。

保留 GPT / Claude / 中转 / 拼车 / 账号这一档，丢掉纯 VPS、小鸡帖。标题里若能看出金额，只放在 `extracted`，`confidence` 保持 `low`。这不会变成卡网在售，也不会写成官方报价。

页面在 `/signals`，标题是论坛线索，不是第五个价格模块。
