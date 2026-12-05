import type { Metadata } from "next";

import { brand } from "@/lib/brand";

/** Production origin for 比价雷达. Override with NEXT_PUBLIC_SITE_URL when needed. */
export const PRODUCTION_SITE_ORIGIN = "https://aiprice.aigcfast.com";

export const HOME_META_DESCRIPTION =
  "对照 ChatGPT Plus、Claude Pro、Gemini Pro、Grok Plus 等 AI 订阅的卡网库存、官方 API 现金价与中转报价，区分缺货、过期和质保。本站不卖货、不收款。";

const DATA_BACKED_SITEMAP_PATHS = new Set([
  "/",
  "/channels",
  "/official-prices",
  "/official-api",
  "/api-transit",
  "/compare",
  "/calculator",
  "/pk",
]);

/** Use a real catalog refresh time only for routes whose visible data changes with collection. */
export function sitemapLastModified(path: string, generatedAt: string): string | undefined {
  return DATA_BACKED_SITEMAP_PATHS.has(path) ? generatedAt : undefined;
}

function usableOrigin(raw: string | undefined): URL | null {
  if (!raw) return null;
  try {
    const url = new URL(raw.trim());
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    const host = url.hostname.toLowerCase();
    if (host === "localhost" || host === "127.0.0.1" || host === "0.0.0.0" || host.endsWith(".local")) return null;
    return new URL(url.origin);
  } catch {
    return null;
  }
}

/** Canonical site origin. Never localhost. Falls back to the production host. */
export function getSiteUrl(): URL {
  return usableOrigin(process.env.NEXT_PUBLIC_SITE_URL) ?? new URL(PRODUCTION_SITE_ORIGIN);
}

/** Absolute canonical URL on the public origin. */
export function absoluteUrl(path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return new URL(normalized, getSiteUrl()).toString();
}

export function clip(text: string, max = 120): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1)}…`;
}

export function pageMetadata(input: {
  title: string;
  description: string;
  path: string;
  absoluteTitle?: boolean;
  index?: boolean;
}): Metadata {
  const description = clip(input.description, 170);
  const fullTitle = input.absoluteTitle ? input.title : `${input.title} · ${brand.name}`;
  const url = absoluteUrl(input.path);
  const imageAlt = "比价雷达：价格对照工具，不是商店";
  const image = getSiteUrl()
    ? [{ url: absoluteUrl("/og"), width: 1200, height: 630, alt: imageAlt }]
    : undefined;
  return {
    title: input.absoluteTitle ? { absolute: input.title } : input.title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      locale: "zh_CN",
      siteName: brand.name,
      title: fullTitle,
      description,
      url,
      ...(image ? { images: image } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      ...(image ? { images: image.map((item) => item.url) } : {}),
    },
    robots: input.index === false ? { index: false, follow: false } : { index: true, follow: true },
  };
}
