import type { Confidence, ForumPriceSignal, SignalModuleHint } from "./types";

/**
 * 帖子是否值得留下，沿用 lead-scraper `analysis/buyer_intent.py` 的
 * `POST_FILTER_KEYWORDS`（GPT / Claude / 中转 / 拼车 / 账号这一档）。
 *
 * 没有照搬 `analysis/keywords.py` 的 `AI_KEYWORDS`。那里的 `ai`、`模型`、`agent`
 * 太宽，采集方案里已经写明容易误伤。这里只做价格线索门禁，不是新的爬虫。
 */
export const POST_FILTER_KEYWORDS = [
  "gpt",
  "chatgpt",
  "openai",
  "claude",
  "codex",
  "gemini",
  "拼车",
  "合租",
  "中转站",
  "中转",
  "倍率",
  "代充",
  "成品号",
  "卖号",
  "出号",
  "1:1",
  "1比1",
  "充值",
] as const;

/**
 * 纯 VPS / 小鸡帖丢掉。和本机 lead-scraper-ui 的排除意图一致：
 * 只有主机词、没有上面的 AI 价格词，才丢弃。两者都出现时保留。
 */
export const VPS_ONLY_TERMS = [
  "vps",
  "小鸡",
  "鸡仔",
  "lowend",
  "low end",
  "独立服务器",
  "虚拟主机",
  "nat小鸡",
] as const;

const ASCII_WORD = /^[a-z0-9]+$/i;

function hits(text: string, keywords: readonly string[]): string[] {
  const haystack = text.toLowerCase();
  const found: string[] = [];
  for (const keyword of keywords) {
    const needle = keyword.toLowerCase();
    if (ASCII_WORD.test(needle)) {
      const pattern = new RegExp(`(?:^|[^a-z0-9])${needle}(?:$|[^a-z0-9])`, "i");
      if (pattern.test(haystack)) found.push(keyword);
    } else if (haystack.includes(needle)) {
      found.push(keyword);
    }
  }
  return found;
}

export function aiPriceKeywordHits(text: string): string[] {
  return hits(text, POST_FILTER_KEYWORDS);
}

export function vpsKeywordHits(text: string): string[] {
  return hits(text, VPS_ONLY_TERMS);
}

/** 没有 AI 价格词，或只命中 VPS/小鸡时，不进入线索。 */
export function keepAsForumSignal(text: string): boolean {
  return aiPriceKeywordHits(text).length > 0;
}

export function moduleHintFor(text: string): SignalModuleHint {
  const value = text.toLowerCase();
  if (/中转|倍率/.test(value)) return "api-transit";
  if (/token|百万|api/.test(value) && /价|费用|刀|美元|人民币|元/.test(value)) return "official-api";
  if (/官方/.test(value) && !/代充|拼车|成品号|卡网/.test(value)) return "official-prices";
  if (/拼车|代充|成品号|卡网|cdk|车位|合租|充值|卖号|出号/.test(value)) return "channels";
  return "unknown";
}

/**
 * 标题里非常显眼的金额。抽出来只放在线索的 extracted 上，置信度保持 low。
 * 不会变成 ChannelListing，也不会进入 pickLowest。
 */
export function extractLoosePrice(text: string): ForumPriceSignal["extracted"] | undefined {
  const cny = text.match(/(\d+(?:\.\d+)?)\s*(?:元|块|rmb|cny|r)(?:\s*\/\s*月)?/i);
  if (cny) {
    const priceCny = Number(cny[1]);
    if (Number.isFinite(priceCny)) return { priceCny, currency: "CNY", productText: text.slice(0, 80) };
  }
  const usd = text.match(/(?:\$|usd)\s*(\d+(?:\.\d+)?)/i);
  if (usd) {
    const amount = Number(usd[1]);
    if (Number.isFinite(amount)) return { currency: "USD", productText: text.slice(0, 80) };
  }
  return undefined;
}

export function signalConfidence(): Confidence {
  return "low";
}
