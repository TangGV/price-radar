import { brand, disclaimer } from "@/lib/brand";
import { absoluteUrl } from "@/lib/seo";

export const homeFaqs = [
  {
    q: "比价雷达是卖会员的吗？",
    a: "不是。这里不卖货、不收款、不代充，也不把任何店标成推荐。要付钱，回到原平台自己下单。",
  },
  {
    q: "最低价为什么不是列表里最小的那个数字？",
    a: "缺货和过期的低价不能获胜。平台店是默认范围，自建站要手动打开。只保首登的成品号可以出现在「任意渠道」，但进不了「可靠渠道」。",
  },
  {
    q: "成品号便宜在哪里？",
    a: "便宜通常来自活动、资格或转手账号，不来自官方正价。卖家知道初始密码，辅助邮箱没换干净就有被找回的可能。质保订阅一般只保掉会员，不保封号。",
  },
  {
    q: "网页订阅能不能当 API 用？",
    a: "不能直接当成。ChatGPT Plus、Claude Pro 这类是产品里的额度。官方 API 按 token 另计。中转站如果把订阅池包装成接口，要单独看上游标签和缓存。",
  },
  {
    q: "看到异常报价怎么办？",
    a: "先去原平台核对。不要把密码、验证码或登录态发给任何人，包括本站的举报框。举报按钮只把说明写进预留接口，现在存在本机示例文件里。",
  },
] as const;

export function organizationJsonLd() {
  const url = absoluteUrl("/");
  return {
    "@type": "Organization",
    name: brand.name,
    alternateName: brand.nameEn,
    url,
    description: "比价雷达整理公开价格信息，不卖货、不收款、不代充。",
  };
}

export function datasetJsonLd() {
  return {
    "@type": "Dataset",
    name: "比价雷达公开价格目录",
    description:
      "汇总 priceai.cc、llmpricing.dev、zicq.com 和 grandet.ai 的公开 JSON。卡网库存不是官方订阅月费。OpenRouter 同步价不是厂商一手价目。USD_CREDIT 与 CNY_CREDIT 是额度，不是美元现金。",
    url: absoluteUrl("/official-api"),
    inLanguage: "zh-CN",
    creator: { "@type": "Organization", name: brand.name, alternateName: brand.nameEn, url: absoluteUrl("/") },
    isBasedOn: [
      "https://data.priceai.cc/latest.json",
      "https://llmpricing.dev/api/models.json",
      "https://zicq.com/data/llm-rankings.json",
      "https://grandet.ai/public-data/price-finder.json",
    ],
    license: "https://creativecommons.org/licenses/by/4.0/",
  };
}

export function websiteJsonLd() {
  const url = absoluteUrl("/");
  return {
    "@type": "WebSite",
    name: brand.name,
    alternateName: brand.nameEn,
    description: brand.tagline,
    inLanguage: "zh-CN",
    ...(url.startsWith("http") ? { url } : {}),
  };
}

export function webAppJsonLd() {
  const url = absoluteUrl("/");
  return {
    "@type": "WebApplication",
    name: brand.name,
    alternateName: brand.nameEn,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    inLanguage: "zh-CN",
    isAccessibleForFree: true,
    description: disclaimer,
    ...(url.startsWith("http") ? { url } : {}),
  };
}

export function faqJsonLd() {
  return {
    "@type": "FAQPage",
    mainEntity: homeFaqs.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: item.a },
    })),
  };
}

export function breadcrumbJsonLd(items: Array<{ name: string; path: string }>) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => {
      const url = absoluteUrl(item.path);
      return {
        "@type": "ListItem",
        position: index + 1,
        name: item.name,
        ...(url.startsWith("http") ? { item: url } : {}),
      };
    }),
  };
}

export function jsonLdGraph(nodes: object[]) {
  return {
    "@context": "https://schema.org",
    "@graph": nodes,
  };
}
