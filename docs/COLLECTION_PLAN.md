# 比价雷达数据采集方案（基于现有采集项目）

> 依据 2026-11-30（夏威夷时间，Pacific/Honolulu，UTC-10）对 GitHub 仓库的核对结果。只写现有项目真正具备的能力，不把论坛帖当成官方价，也不把未合并 PR 当成已上线功能。
>
> 本仓库里的导入契约和线索接口见 [DATA_SOURCES.md](./DATA_SOURCES.md)。当时核对的默认分支是 `master` 的 `4b9f326`；若 `master` 又往前走了，以最新的 `master` 为准，不要用落后的 `main`。

## 1. 结论先说

现有采集项目能稳定提供的，是 **AI 相关论坛帖子和评论**（标题、作者、链接、时间、正文/评论），不是卡网库存表、不是官方套餐地区价、不是官方 API 单价表，也不是中转站倍率表。

因此：

- **短期（第一阶段）**：用现有采集产出「论坛线索 / 价格传闻」，只作为研究层或低置信信号，**禁止进入比价雷达的默认可买最低价**。
- **四个正式模块**（卡网订阅、官方订阅、官方 API、中转 API）要上真实数字，必须另建合规的官方/授权数据源；现有爬虫填不上这个缺口。
- 站点已经准备好导入契约、来源标注和夹具回退。未接通的模块继续显示 SAMPLE，不得把虚构数字写成实时行情。

## 2. 现有采集项目盘点

在 TangGV 名下按名称/描述检索 `collect`、`crawler`、`scraper`、`spider`、`采集`、`dc`、`panel`、`price` 后，与本任务相关的只有下面这些。未把签证预约采集、英雄联盟皮肤爬虫、2023 年的免费 ChatGPT 地址汇总、或未合并的无关 PR 算进本方案。

### 2.1 lead-scraper（主力，仍在跑）

| 项 | 事实 |
| --- | --- |
| 仓库 | 私有 [TangGV/lead-scraper](https://github.com/TangGV/lead-scraper)，默认分支 `master` |
| GitHub 代码 | 最新提交 `235d60d`（2026-08-31 03:24 夏威夷时间），最后一次 push 在 2026-09-29 02:24 夏威夷时间 |
| 本机状态 | 本机检出同一提交。`scripts/collect_latest.sh`、`data/README.md` 和运行产物 **未进 GitHub** |
| 用途 | 精准获客爬虫：抓 NodeSeek / V2EX / LINUX.DO 的公开主题与评论，可选 AI 关键词和买家意图标签 |
| 站点与方式（高层） | 协议定义在 `protocols/*.json`。NodeSeek：交易 / 推广 / 拼车分类的页面解析；V2EX：公开 JSON，失败则按协议回退节点页；LINUX.DO：Discourse JSON（最新 / 今日热帖 / 热门）；另有可选 GitHub Issues。主通道是浏览器会话，不是卡网或官方价目 API |
| 输出 | `leads/` 下 CSV（及可选 Excel）。主题列：`来源, 分类, 标题, 作者, 链接, 发布时间, 浏览量, 回复数`。评论列：`来源, 帖子标题, 帖子链接, 楼层, 作者, 内容, 发布时间`。CLI `--output-format json` 输出 `CollectResult`（`Record` + 元数据）。增量状态在 `leads/.state/` |
| 是否已抽出结构化价格 | **没有。** 分析层只有主题过滤和买家意图词，没有 `priceCny`、店名、官方套餐、token 单价或汇率字段 |
| 节奏与鉴权 | GitHub 仓库内无定时脚本。本机未提交的 `scripts/collect_latest.sh` 按三站、每站 2 页列表 + 最多 30 帖评论采集，输出到 `data/runs/<东京时间戳>/`，`data/latest` 指向最新一次。本机近 14 次运行间隔约 25–35 分钟。最新一次 `20261130_204510`（东京时间 20:45，即夏威夷时间 2026-11-30 01:45）三站都成功：NodeSeek 602 帖 / 154 评，V2EX 50 帖 / 128 评，LINUX.DO 168 帖 / 2155 评。默认需要本地代理，本机用 `LEAD_ALLOW_DIRECT=1` |
| 分析范围 | `analysis/keywords.py` 的 AI 主题词；`analysis/buyer_intent.py` 的帖子筛选词面向 GPT / Claude / 中转 / 拼车 / 账号。本机还有未入库的浏览 UI，只读最新一次运行，并自动忽略纯小鸡/VPS 帖 |

**能给比价雷达的：** 卡网/中转/拼车相关的论坛线索、口风变化、疑似报价文本。只能标成「论坛采集、低置信」。

**不能给的：** 可买的卡网库存、官方地区标价、官方 API 单价、中转站综合倍率、汇率。

2026-10-02 的本机烟测曾记录 NodeSeek 在无住宅代理时容易卡住；当天的定时任务已能出 NodeSeek 列表，但不能假定出口 IP 永远可用。历史上共享出口被 NodeSeek 封过、同时 linux.do / V2EX 仍可用，方案里要按站隔离失败，不要让一站卡住三站。

忽略未合并的 PR #22（Claude 环境启动器），与采集无关。其余未合并 PR（如 #18「接入 IDC Flare、搜索 DeepSeek 中转」、#19 Cursor 线索、#13/#14 登录后动作）**都不是 master 上的能力**，本方案不依赖它们，也不建议为比价雷达去做登录发帖或接管账号。

### 2.2 nodeseek-crawler（较早的多站论坛爬虫，已不活跃）

| 项 | 事实 |
| --- | --- |
| 仓库 | 私有 [TangGV/nodeseek-crawler](https://github.com/TangGV/nodeseek-crawler)，描述：多站点论坛爬虫 (NodeSeek / V2EX / Linux.do) |
| 状态 | 默认 `master` 最新提交 `aeae7d5`，最后 push 在 2026-07-22 05:14 夏威夷时间，约四个月未更新 |
| 用途 | 给 AI 分析提供论坛数据包：列表、详情、评论 |
| 方式（高层） | 浏览器抓列表/详情；也有更轻的公开源：V2EX 公开 API、NodeSeek RSS、LINUX.DO `latest.rss`。定时策略文档写明：30 分钟轻量模式用 RSS/API；NodeSeek 浏览器详情应拆成低频补全。仓库里还有 LowEndTalk / LowEndSpirit RSS（VPS 向），**不要进入比价雷达的 AI 价格模块** |
| 输出 | `data/latest/{site}_posts.json`、`{site}_details.json`、`manifest.json`（schema v1.0，含 `crawled_at`）。字段是帖子模型（标题、作者、分类、浏览/回复、正文、评论），没有价格列。也可经 `src/dc_export.py` 写入 DC 的 SQLite：`items` 与 `item_details` |
| 节奏 | `docs/SCHEDULED_COLLECT.md` 写 30 分钟；`deploy/systemd/dc-forum-collect.timer` 写每 15 分钟。这次核对 **没有** 验证任何远端机器是否仍在跑，也 **不得** 向 VPS2 部署 |

**能给比价雷达的：** 与 lead-scraper 同类的论坛帖数据包，以及一种写入 DC 库的现成路径。作为备用管道，不作为主力（代码停更更久，也没有看到与 lead-scraper 同频的新鲜产物）。

**不能给的：** 同样不能当官方价或卡网库存。

### 2.3 nodeseek-drission-automation（采集中心面板 DC，已不活跃）

| 项 | 事实 |
| --- | --- |
| 仓库 | 私有 [TangGV/nodeseek-drission-automation](https://github.com/TangGV/nodeseek-drission-automation)，描述：Multisite data collection center panel (DC) |
| 状态 | 默认 `master` 最新提交 `1c037f6`，最后 push 在 2026-06-30 05:20 夏威夷时间，约五个月未更新 |
| 用途 | 多站点数据采集与 Web 预览面板。Python 采集 + SQLite（`data/collector.db`）+ TypeScript/Next 面板。重点是论坛运营工作台（搜索、预览、健康诊断、行动建议反馈），不是报价目录 |
| 站点 | `sites.json` 默认以公开 RSS/API 为稳定源：NodeSeek、linuxdo、v2ex，以及 LowEndTalk/LowEndSpirit（忽略）、GitHub Trending、Hacker News、Lobsters、Product Hunt、DEV.to AI、Reddit r/LocalLLaMA 与 r/selfhosted。配置注明遇 Cloudflare 时只用公开 RSS 或等待合法人工会话，不绕过风控。预览只抓公开可见页面，不模拟登录 |
| 输出 | SQLite `items`：`site, external_id, url, title, category, author, published, summary, last_seen`。爬虫还可写入 `item_details`（正文、评论 JSON）。`Post` 模型同样没有价格字段。面板 API 是 `/api/posts`、`/api/post-preview`、`/api/collect` 等，不是比价雷达的 `/api/v1/*` |
| 「机会雷达」 | `opportunity.py` / 报告层是给运营看的行动建议（值不值得跟进），不是结构化报价抽取 |

**能给比价雷达的：** 若日后重新启用，可做论坛线索的检索与存储中心。需要一层新的导出/映射，才能对上比价雷达类型。映射脚本里留了这个形状的说明，没有做在线客户端。

**不能给的：** 不能直接当四个价格模块的上游。

## 3. 与四个模块的缺口

| 比价雷达模块 | 现有项目能否供数 | 说明 |
| --- | --- | --- |
| 卡网订阅 `/channels` | 不能直接供可买价 | 论坛交易/拼车帖里常有「30 元/月」这类口头价，但没有店铺、库存、质保、购买链接等结构化字段，也不能默认视为 platform 在售 |
| 官方订阅 `/official-prices` | 不能 | 没有任何项目在抓官方站点或应用商店的地区标价 |
| 官方 API `/official-api` | 不能 | 没有官方每百万 token 价或 Coding Plan 采集器 |
| 中转 API `/api-transit` | 不能 | 没有中转站倍率/上游/可用性采集器。未合并的 PR #18 不能算已有能力 |
| 汇率 `fx` | 不能 | 夹具里的汇率是示例；采集项目不提供汇率 |
| 研究/线索 `/signals` | **可以** | lead-scraper（首选）以及可选的 crawler/DC 论坛数据，过滤后作为「采集线索」 |

## 4. 分阶段计划

### 第 0 阶段 — 先改比价雷达契约（不造假价）

这一阶段落在本仓库，不改私有采集仓库：

1. `sample` 是布尔值，并带来源字段：来源站点、采集时间、新鲜度、置信度、`sample | collected | official | manual`。
2. 导入路径读一份与夹具同形的 JSON（`PRICE_DATA_SOURCE=file`），按模块回退到 mock。
3. 「论坛线索」数据结构和只读 `GET /api/v1/signals`，映射 lead-scraper 的 CSV / `CollectResult`，**默认不进入最低价计算**。
4. 界面保留 SAMPLE；采集数据和官方数据用不同标记。对照板上只要官方列或卡网列还是夹具，就保持 SAMPLE。
5. `docs/DATA_SOURCES.md` 写了真正的信封和导入文档。本文是中文采集方案。
6. 测试覆盖映射、回退，以及论坛线索不能获胜。

### 第 1 阶段 — 用 lead-scraper 做论坛线索（现在就能做）

**谁来做：** lead-scraper 继续作为唯一仍在产出新鲜数据的主力。

**产出：** 仅 AI 相关线索（沿用现有词表：GPT / Claude / 中转 / 拼车 / 账号等；丢掉纯 VPS / 小鸡）。每条包含来源站、URL、标题、作者、发布时间、采集时间、原文摘录；若做启发式抽价，必须标 `confidence: low`，且不得写入官方模块。

**落到站点的方式：**

1. 定时（见第 5 节）跑现有采集命令。
2. 过滤后写成比价雷达的 `signals` JSON（价格模块留空）。本仓库的 `scripts/map-lead-scraper.ts` 做这一步。
3. 把该文件放到 `PRICE_DATA_IMPORT_PATH`，或以后交给契约相同的 http 上游。
4. 四个正式模块在没有合格官方/库存源之前，继续用夹具 + SAMPLE。

**可选：** 若要重新启用 DC，只把它当线索检索库，经导出脚本生成上述 JSON。不要把 LowEndTalk 等 VPS 源混进比价雷达。nodeseek-crawler 仅在需要 RSS 轻量补漏、且 lead-scraper 某站失败时作为后备，不默认双跑加重站点负担。

### 第 2 阶段 — 必须另建的新采集（现在没有）

下列缺口都要新做或走授权/人工维护，**不能把未授权的商店爬取写成已经存在的能力**：

| 缺口 | 服务模块 | 建议方向（合规优先） |
| --- | --- | --- |
| 官方订阅地区价 | `/official-prices` | 厂商公开定价页、官方应用商店标价，或人工校对后的受控表格；需来源 URL 与采集/校对时间 |
| 官方 API 与 Coding Plan | `/official-api` | 厂商公开定价页或官方文档/API（仅在条款允许时）；网页订阅月费不得写入 token 单价 |
| 卡网库存与店名 | `/channels` | 与平台/店家约定的 feed、对方提供的公开目录，或受控人工录入。论坛口头价不能充当在售库存 |
| 中转站倍率与可用性 | `/api-transit` | 站方授权接口、公开文档，或站长自主提交并审核。未授权抓后台/控制台不在范围内 |
| 汇率 | `fx` | 单一、具名的公开汇率源，带 `asOf`；不要编数字 |

第 2 阶段数据才能把对应模块的 `sample` 改为 `false`，并把 `provenance.kind` 标为 `official` 或经审核的 `manual` / `collected`。即便如此，默认可买最低价仍应沿用现有 `src/lib/pricing.ts` 规则（库存、店铺类型、质保、新鲜度）。

### 第 3 阶段 — 稳定运营

- 按模块看健康度：某源过期或失败时，该模块显示过期/回退，而不是用过期数字或夹具冒充实时价。
- 举报仍只进审核队列，不自动下架，不接收密码或登录态。
- 不为了「多采一点」去加重反风控或登录后发帖。

## 5. 节奏、质检、接入方式

**建议节奏（可按站点压力下调）：**

| 任务 | 建议频率 | 执行者 |
| --- | --- | --- |
| 三站最新列表 + 有限评论（AI 线索） | 先日更 1–2 次；若继续 30 分钟一次，必须观察失败率和条款 | lead-scraper（已有本机约半小时任务，可考虑降频） |
| 线索过滤并发布 JSON | 每次采集成功后 | `scripts/map-lead-scraper.ts` |
| 官方价/官方 API（第 2 阶段有源之后） | 每日或厂商更新后 | 新的官方采集或人工校对 |
| 卡网 / 中转（第 2 阶段有授权源之后） | 按约定，宁慢勿假 | 授权 feed 或提交审核 |
| 汇率 | 每日一次 | 具名公开源 |

本机当前约 30 分钟一次对三站都较密。LINUX.DO 单页历史上就要 30–60 秒。对外站点建议先收敛到日更，减少风控与条款风险。失败要按站隔离。

**质检：**

- 采集成功：每站记录数、耗时、错误列表（lead-scraper 已有 `CollectMeta.errors` 与 run 报告）。
- 过滤质检：抽查是否混入 VPS / 小鸡；AI 命中是否过宽（`ai` 这类词容易误伤，所以比价雷达的线索门禁用的是更窄的买家筛选词，而不是整份 `AI_KEYWORDS`）。
- 发布质检：JSON 通过校验；`sample` / `provenance` 与内容一致；线索不能出现在默认最低价里。
- 新鲜度：继续用现有 `PRICE_FRESH_HOURS`（默认 12）和 `PRICE_STALE_HOURS`（默认 48）；过期行标记「已过期 · 勿当可买价」。
- 禁止：用论坛传闻填官方模块；在缺倍率时编造综合倍率；把 mock 数字去掉 SAMPLE。

**接入路径：** 采集机 → 过滤映射 → `data/imported/latest.json`（或等价 http 上游，契约与 `/api/v1/*` 的 schema 一致）→ 比价雷达 `file` / `http` 数据源。不要把 `PRICE_DATA_SOURCE_URL` 指回本站。

## 6. 风险

- **过期数据：** 论坛帖更新快，口头价第二天可能失效。线索默认低置信、不参与可买最低价。
- **NodeSeek 封锁：** 历史上共享出口被封时，linux.do / V2EX 仍可能可用。按站超时和失败隔离。不要为此添加指纹规避或账号接管工具。
- **条款与法律：** 只采集公开可见内容，遵守各站条款与抓取频率。官方价和店库存优先用公开文档、授权 feed 或人工校对。
- **论坛传闻 ≠ 官方价：** 这是本方案最硬的一条。对照板上的「官方」列只能来自官方或经审核的官方表。
- **类型与文案风险：** `sample` 已改为布尔值。夹具继续标 SAMPLE；没有合格源时不要摘掉这个标记。
- **分支风险：** 补丁打在 `master` 上，不以落后的 `main` 为基准。
- **范围：** 只做 AI 价格相关主题。忽略 VPS / 小鸡。不部署到 VPS2，不申请调用方密钥，不发布 Origin draft。

## 7. 建议的工作顺序

1. 第 0 阶段契约：来源字段、导入文件、线索 API、文档与测试。私有采集仓库不动。
2. 把 lead-scraper 的输出经过滤写成第一份 `signals` 文件（可先手跑映射脚本）。
3. 站点上的论坛线索页只做研究视图，四个正式模块仍为 SAMPLE，直到各自有合格源。
4. 单独规划第 2 阶段的官方/授权数据源；有合格源后再逐个模块摘掉 SAMPLE。
