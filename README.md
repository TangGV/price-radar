# 比价雷达

中文 AI 价格对照站。它把官方订阅、卡网、官方 API 和中转 API 放在同一个入口里，用来看价格口径、库存、门槛和有没有把关键信息写出来。

本站不卖货、不收款、不代充，也不为任何店铺或中转站背书。仓库里的价格是虚构示例，页面上有 SAMPLE 标记。

## 本地运行

需要 Node.js 22。

```bash
npm install
npm run dev
```

开发服务器是 [http://127.0.0.1:43127](http://127.0.0.1:43127)。

公开部署前设置站点地址，用来生成 canonical、Open Graph、Twitter 和 sitemap 的绝对链接。分享图在 `/og`（1200×630）。未设置时，canonical 和 sitemap 使用站内路径，页面不会写入 `localhost` 图片地址。

```bash
NEXT_PUBLIC_SITE_URL=https://example.com npm run build
```

把 `https://example.com` 换成实际域名，不要带路径。未设置或格式不对时，`getSiteUrl()` 返回空。

```bash
npm test
npm run build
```

`npm test` 检查最低价、过期价和示例夹具。`npm run build` 做类型检查和生产构建。

## 页面

| 路径 | 作用 |
| --- | --- |
| `/` | 首页分流，并给出官方 / 可靠渠道 / 任意渠道三列 |
| `/channels` | 卡网商品组。默认只有平台店，最低价只用有货且未过期的报价 |
| `/channels/[groupId]` | 一组里的全部示例报价，含缺货、过期和自建站 |
| `/official-prices` | 官方地区标价，按同一条汇率换成人民币 |
| `/official-prices/[planId]` | 某个套餐的地区和商店样本 |
| `/official-api` | 官方 token 价，以及订阅 / Coding Plan。两者不是一回事 |
| `/api-transit` | 中转分组。可按模型族筛选，也可改成按站点看区间 |
| `/api-transit/[relayId]` | 一个示例站的全部分组 |
| `/compare` | 三列对照，地址可带 `product` 和 `research` |
| `/calculator` | 按 token 或按订阅额度估算 |
| `/pk` | 最多三列并排，选择写在 `ids` 查询串里 |
| `/guides` | 购买路径和风险说明 |
| `/benchmarks` | 参照了哪些站点，以及哪里做得不同 |

搜索在顶栏，快捷键是 `Ctrl/⌘ K` 或 `/`。货币开关只改变显示，汇率来自 `GET /api/v1/fx`。

## API

前缀是 `/api/v1`。响应信封仍是 `schemaVersion: "1.0.0"`。示例模块带 `sample: true`。`PRICE_DATA_SOURCE=file` 可以读一份导入 JSON；空着的价格模块继续用夹具。论坛线索在 `/signals`，不进入最低价。细节见 [docs/DATA_SOURCES.md](docs/DATA_SOURCES.md)。

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/v1/channels` | 商品组。`view=listings` 时返回单条报价 |
| GET | `/api/v1/official-prices` | 官方套餐。`view=regions&planId=` 返回地区价 |
| GET | `/api/v1/official-api` | 官方模型。`view=plans` 返回订阅和 Coding Plan |
| GET | `/api/v1/relays` | 中转分组。`view=stations` 返回站点摘要 |
| GET | `/api/v1/fx` | 唯一汇率和日期 |
| GET | `/api/v1/meta` | 同步时间、条数、默认过滤和过期阈值 |
| GET | `/api/v1/search?q=` | 跨模块搜索。论坛线索标成研究项，不是可买商品 |
| GET | `/api/v1/signals` | 论坛线索。`q`、`site`、`page`、`pageSize`。不是官方价 |
| GET | `/api/v1/compare?product=chatgpt-plus` | 三列对照。`research=1` 让缺货和过期参与 |
| GET | `/api/v1/items?ids=official-plan:op-chatgpt-plus,relay-quote:rq-chenghai-claude` | PK 数据，最多 3 个 |
| GET | `/api/v1/export` | 接近公开价目 JSON 的示例导出 |
| POST | `/api/v1/reports` | 标记一条记录。现在写到 `.data/reports.json` |

常用查询参数：`q`、`page`、`pageSize`（最大 100）、`sort`、`platform`、`family`、`shopKind`、`includeOos`、`includeStale`。布尔值用 `1`。

举报正文：

```json
{
  "targetType": "channel_listing",
  "targetId": "cl-ripao",
  "reason": "not_as_described",
  "detail": "标题写有货，原站已经下架。"
}
```

`reason` 可以是 `not_as_described`、`suspected_fraud`、`stale_or_oos`、`wrong_price`、`other`。不要提交密码、验证码或登录态，接口会拒绝这类文字。

## 结构

- `data/fixtures/`：示例 JSON。店铺名和链接都是虚构的。
- `data/imported/`：可选的导入文件。`latest.json` 不提交。
- `src/lib/types.ts`：schema 1.0.0 的类型。
- `src/lib/pricing.ts`：最低价、新鲜度、综合倍率、披露分和月费估算。
- `src/lib/catalog.ts`：把夹具里的 `ageHours` 换成请求时刻的时间。
- `src/lib/mock-source.ts`：`PriceDataSource` 的示例实现。
- `src/app/api/v1/`：页面已经在用的 Route Handlers。

- `src/lib/seo.ts`：canonical、Open Graph 和站点地址。`NEXT_PUBLIC_SITE_URL` 未设置时不编造正式域名。
- `src/app/robots.ts`、`src/app/sitemap.ts`、`src/app/og/route.tsx`：爬虫规则、站点地图和 1200×630 分享图。

换数据源的步骤写在 [docs/DATA_SOURCES.md](docs/DATA_SOURCES.md)。

## 已经定下的口径

- 新鲜：12 小时内。老化：不到过期阈值。过期：默认 48 小时，可用 `PRICE_STALE_HOURS` 改。
- 卡网默认最低价：平台店、有货、未过期。缺货和过期可以更低，但不会获胜。
- 可靠渠道：还要是代充或 CDK，并且质保写明掉订阅或封号。
- 任意渠道：有货且未过期即可，包含成品号和自建站。
- 综合倍率缺任一项就为空，页面写「无法计算」。
- 网页订阅和 Coding Plan 都标成不是 API token。
- 示例汇率固定为 1 美元 = 7.15 人民币，日期写在汇率接口里。
