export const benchmarks = [
  {
    name: "PriceAI",
    url: "https://priceai.cc/",
    kept: "首页按「你现在要买什么」分流到卡网、官方订阅、官方 API、中转 API。保留有货最低价、质保词、平台店默认开启、综合倍率公式和购买前风险说明。",
    changed: "不沿用它的视觉和商标。最低价、可靠渠道、任意渠道分成三列；过期价有明确警告；缺字段保持未披露。指南是重写的，不复制原文。",
  },
  {
    name: "Grandet",
    url: "https://grandet.ai/zh-CN/",
    kept: "官方、可靠供给和任意渠道并排，并公开汇率。",
    changed: "可靠渠道有书面定义：平台店、代充或 CDK、质保掉订阅或封号、有货、未过期。任意渠道单独标出成品号风险。",
  },
  {
    name: "NeedMoreTokens",
    url: "https://www.needmoretokens.com/zh-CN/api-pricing",
    kept: "按模型看输入、输出、缓存和检查时间，不把美元现金和未知充值比例混成一个最低价。",
    changed: "充值倍率缺失时综合倍率直接无法计算，并标明口径是官方美元还是官方人民币。",
  },
  {
    name: "ZICQ",
    url: "https://zicq.com/zh/rankings/models?dim=price",
    kept: "排名之外提供 PK 和月费估算。",
    changed: "PK 用可分享的查询串，最多三列，覆盖订阅、模型和中转分组，不只比模型榜。",
  },
  {
    name: "LLM Pricing",
    url: "https://llmpricing.dev/zh/api/",
    kept: "提供一份接近公开 JSON 的导出，方便以后接入。",
    changed: "导出带 schemaVersion 和 sample 标记。当前文件是示例，不是活的市场快照。",
  },
  {
    name: "Artificial Analysis",
    url: "https://artificialanalysis.ai/zh/leaderboards/providers",
    kept: "价格旁边放可用率和样本量，不用单一低价代表质量。",
    changed: "样本少于 20 不会因为可用率高就进优选。延迟没有真实探针，所以不编造延迟排名。",
  },
];
