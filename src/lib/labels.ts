import type {
  DeliveryType,
  Freshness,
  ModelFamily,
  PayBarrier,
  ProductFamily,
  QualityTier,
  ShopKind,
  StockStatus,
  StoreChannel,
  UpstreamType,
  WarrantyScope,
} from "./types";

export const FAMILY_LABEL: Record<ProductFamily, string> = {
  chatgpt: "ChatGPT",
  claude: "Claude",
  gemini: "Gemini",
  grok: "Grok",
  kiro: "Kiro",
  other: "其他",
};

export const MODEL_FAMILY_LABEL: Record<ModelFamily, string> = {
  claude: "Claude",
  gpt: "GPT",
  gemini: "Gemini",
  grok: "Grok",
  domestic: "国产",
  other: "其他",
};

export const SHOP_LABEL: Record<ShopKind, string> = {
  platform: "平台卡网",
  self_hosted: "自建站",
};

export const DELIVERY_LABEL: Record<DeliveryType, string> = {
  recharge: "代充",
  finished_account: "成品号",
  cdk: "CDK",
  seat: "席位",
  other: "其他",
};

export const WARRANTY_LABEL: Record<WarrantyScope, string> = {
  subscription: "质保掉订阅",
  ban: "含封号",
  first_login: "只保首登",
  none: "无质保",
  undisclosed: "未披露",
};

export const STOCK_LABEL: Record<StockStatus, string> = {
  in_stock: "有货",
  out_of_stock: "缺货",
  unknown: "库存未知",
};

export const FRESH_LABEL: Record<Freshness, string> = {
  fresh: "新鲜",
  aging: "变旧",
  stale: "过期",
  unknown: "时间未知",
};

export const CHANNEL_LABEL: Record<StoreChannel, string> = {
  official_site: "官网",
  app_store: "App Store",
  google_play: "Google Play",
};

export const BARRIER_LABEL: Record<PayBarrier, string> = {
  foreign_card: "需要境外卡",
  regional_ip: "需要地区网络",
  store_region: "商店地区要匹配",
  tax_extra: "标价未含税",
  eligibility: "有资格限制",
};

export const UPSTREAM_LABEL: Record<UpstreamType, string> = {
  official_relay: "官转",
  cloud: "云厂商",
  subscription_to_api: "订阅转 API",
  kiro_or_ide: "Kiro 或 IDE",
  reverse: "逆向",
  undisclosed: "未披露",
};

export const TIER_LABEL: Record<QualityTier, string> = {
  preferred: "优选",
  good: "良好",
  usable: "可用",
  low_sample: "样本不足",
  unmonitored: "未监测",
  stale: "过期",
};

export function formatMoney(amount: number | null | undefined, currency: "CNY" | "USD"): string {
  if (amount == null || Number.isNaN(amount)) return "未披露";
  const formatted = new Intl.NumberFormat("zh-CN", {
    minimumFractionDigits: amount >= 100 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
  return currency === "CNY" ? `¥${formatted}` : `$${formatted}`;
}

export function formatRatio(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return "未披露";
  return `${trimNumber(value)}x`;
}

export function formatPercent(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return "未披露";
  return `${trimNumber(value * 100)}%`;
}

export function trimNumber(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return rounded.toLocaleString("zh-CN", { maximumFractionDigits: 2 });
}

export function formatWhen(iso: string | null, now = new Date()): string {
  if (!iso) return "未记录";
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "未记录";
  const hours = (now.getTime() - t) / 3_600_000;
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))} 分钟前`;
  if (hours < 48) return `${Math.round(hours)} 小时前`;
  const day = new Intl.DateTimeFormat("zh-CN", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(t));
  return day;
}
