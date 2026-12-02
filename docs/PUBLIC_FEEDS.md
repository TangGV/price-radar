# 公开 JSON 数据源

Phase-1 只读四条稳定、有文档的公开 JSON。不抓 HTML / RSC，不请求被 robots 禁止的 `/api/`，不加登录或绕过风控。品牌仍是比价雷达 / PriceRadar。

默认 `PRICE_DATA_SOURCE=mock`，示例夹具和 SAMPLE 标记保持不变。

## 打开采集数据

```bash
npm run collect
PRICE_DATA_SOURCE=public npm run dev
```

`npm run collect` 把规范化结果写到 `data/collected/latest.json`。设置了 `DATABASE_URL` 时，同一次采集会把来源、商品、库存、报价、汇率和价格历史写入 PostgreSQL。原始响应缓存在 `data/collected/cache/`（不提交）。`public` / `file` 读 JSON；生产用 `PRICE_DATA_SOURCE=postgres`。见 [DEPLOY.md](DEPLOY.md)。JSON 文件缺失时，文件模式会报错，不会用夹具填上。

| 变量 | 默认 | 作用 |
| --- | --- | --- |
| `PRICE_DATA_SOURCE` | `mock` | `public` 或 `file` 读采集目录 |
| `PRICE_COLLECTED_PATH` | `data/collected/latest.json` | 目录文件 |
| `PRICE_DATA_IMPORT_PATH` | 空 | 与上一行二选一 |
| `PRICE_FEED_CACHE_DIR` | `data/collected/cache` | 原始缓存 |
| `PRICE_FEED_DELAY_MS` | `700` | 每次上游请求后的间隔 |
| `PRICE_GRANDET_BOARD_LIMIT` | `2` | 每个额度板条数，最大 20 |
| `PRICE_GRANDET_MAX_MODELS` | 全部 | 设成正整数可只查前 N 个模型 |

PriceAI 只在 `snapshot_id` 变化时下载快照。llmpricing 和 ZICQ 带 ETag。Grandet 已缓存的模型板不会重复请求。

## 四条源怎么进模块

| 源 | 读什么 | 进哪里 |
| --- | --- | --- |
| priceai.cc | `https://data.priceai.cc/latest.json`，再按指针下快照 | `/channels`。只保留 ChatGPT / Claude / Gemini / Grok，以及 Cursor、Kiro 等 AI 账号和对应接码。虚拟卡、礼品卡、邮箱和社媒丢掉。试用订阅不和正价 Plus 共用对照键。 |
| llmpricing.dev | `/api/models.json`、`/api/providers.json` | `official` 进 `/official-api`，标成厂商现金价。`cheapest` 进 `/api-transit`，标成最低渠道 USD/1M。CC BY 4.0，署名 LLM Pricing，以及 models.dev、Artificial Analysis、OpenRouter。 |
| zicq.com | `/data/llm-rankings.json` | `/official-api`，标成 OpenRouter 同步价，不是厂商一手价目。丢掉 `-1000000` 这类哨兵。不请求 `/api/`。CC BY 4.0。 |
| grandet.ai | `price-finder.json` 里的模型目录和 `view=compact` 查价 | 厂商现金价和推理云现金价进 `/official-api`。`USD_CREDIT` / `CNY_CREDIT` 进 `/api-transit`，保留额度单位。不扫中转站主机名，不打开 `view=full`。 |

同一模型如果这几边价格不一致，各留一行，并保留来源和观察时间。

## 仍然空着的

- `/official-prices`：没有合格的官方地区订阅月费（例如 ChatGPT Plus 官方月费）。卡网代充价不会填到这里，示例夹具在 `public` 模式下也不回退。
- Coding Plan / 网页订阅额度：这四条 feed 没有这种表。
- 汇率：仍用示例夹具，并标 SAMPLE。不要拿它把额度折成「更便宜的官方价」。
- Need More Tokens、Artificial Analysis：Phase-2。今天能从页面里解析，但没有文档化 JSON，所以只留了延期说明，没有 HTML 抓取器。

新鲜度仍按 `PRICE_FRESH_HOURS`（默认 12）和 `PRICE_STALE_HOURS`（默认 48）。Grandet 的观察窗口可以到大约 10 天，超过 48 小时的额度会标成过期。中转页在采集模式下默认把过期行也列出来，并写明不要当成现在的可买现金价。
