# 部署

生产站点是 https://aiprice.aigcfast.com 。品牌是比价雷达 / PriceRadar。PostgreSQL 是目录和价格历史的记录库。JSON 快照只是采集导出和没有数据库时的后备。Redis 可选，只做缓存，键前缀默认 `aiprice:`，不能单独当数据库。

## 环境变量

不要把密码写进仓库。

| 变量 | 必填 | 作用 |
| --- | --- | --- |
| `DATABASE_URL` | 生产必填 | PostgreSQL 连接串，例如 `postgres://priceradar:…@127.0.0.1:5432/priceradar` |
| `PRICE_DATA_SOURCE` | 生产设为 `postgres` | `mock` 示例、`public` 读 JSON、`postgres` 读数据库 |
| `NEXT_PUBLIC_SITE_URL` | 建议设 | `https://aiprice.aigcfast.com`。不设时也用这个正式域名，localhost 会被忽略 |
| `PORT` | 可选 | `npm start` 监听端口，默认 43127 |
| `REDIS_URL` | 可选 | 缓存采集目录，约 120 秒。连不上就直接读数据库 |
| `REDIS_KEY_PREFIX` | 可选 | 默认 `aiprice:` |
| `PRICE_COLLECT_REQUIRE_DB` | 可选 | 设为 `1` 时，没有 `DATABASE_URL` 的采集会失败 |
| `PRICE_FRESH_HOURS` / `PRICE_STALE_HOURS` | 可选 | 默认 12 / 48 |
| `PRICE_DB_CACHE_MS` | 可选 | 进程内目录缓存时长，默认 60000 毫秒。采集完成后最多这么久才会看到新数据 |
| `NEXT_PUBLIC_FETCH_TIMEOUT_MS` | 可选 | 浏览器改筛选时的请求超时，默认 15000 毫秒 |

## 迁移和采集

```bash
npm ci
npm run db:migrate
DATABASE_URL=postgres://… PRICE_COLLECT_REQUIRE_DB=1 npm run collect
npm run build
```

采集和 `next start` 是两个进程。`db:migrate` 只需要在首次部署或表结构变化后跑一次。

`npm run collect` 会先写 `data/collected/latest.json`，再在有 `DATABASE_URL` 时把来源、商品、卡网库存、报价、汇率和价格历史 upsert 进 PostgreSQL。同一条观察（指纹不变）不会重复写入历史。额度行的单位保持 `usd_credit` / `cny_credit`，不会记成美元现金。生产页面读的是数据库，不是这份 JSON。

表结构在 `src/lib/db/schema.sql`：`sources`、`products`、`listings`、`quotes`、`price_history`、`fx_rates`、`collect_runs`。

## 渲染方式

目录页（`/`、`/channels`、`/official-api`、`/api-transit`、`/compare`、`/official-prices`、`/calculator`、`/pk`）和详情页都在服务端读目录，再把结果作为初始数据传给客户端组件。HTML 第一次响应就带卡网组、模型价和额度行，不依赖后续的 RSC 流或浏览器二次请求。

这些页面是 `force-dynamic`。构建时不会把某一刻的目录烤进 HTML，所以采集后刷新页面就能看到新数据（最多受 `PRICE_DB_CACHE_MS` 影响）。`/benchmarks` 和指南是静态页。

`NEXT_PUBLIC_FETCH_TIMEOUT_MS` 控制客户端改筛选时的请求超时，默认 15000 毫秒。超时会显示错误而不是一直停在加载态。

## systemd

先用反向代理把 https://aiprice.aigcfast.com 转到本机端口。示例 unit：

```ini
[Service]
WorkingDirectory=/opt/price-radar
Environment=NODE_ENV=production
Environment=PORT=43127
Environment=PRICE_DATA_SOURCE=postgres
Environment=NEXT_PUBLIC_SITE_URL=https://aiprice.aigcfast.com
Environment=DATABASE_URL=postgres://priceradar:PASSWORD@127.0.0.1:5432/priceradar
Environment=REDIS_URL=redis://127.0.0.1:6379/0
Environment=REDIS_KEY_PREFIX=aiprice:
ExecStart=/usr/bin/npm start
Restart=on-failure
```

`npm start` 就是 `next start -H 0.0.0.0 -p $PORT`。采集可以另做一个 oneshot timer，里面同样带上 `DATABASE_URL`，命令是 `npm run collect`。不要把数据库密码提交到 git。

采集写入后，进程内目录缓存最多 60 秒（`PRICE_DB_CACHE_MS`）才会刷新。要立刻生效就重启 web 服务。若设了 `REDIS_URL`，采集会主动清掉那个前缀下的目录缓存。
