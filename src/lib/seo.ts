import type { Metadata } from "next";

import { brand } from "@/lib/brand";

/** Public site origin from NEXT_PUBLIC_SITE_URL. Null when unset or invalid. */
export function getSiteUrl(): URL | null {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return new URL(url.origin);
  } catch {
    return null;
  }
}

/** Absolute URL when the site origin is configured, otherwise the path itself. */
export function absoluteUrl(path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  const base = getSiteUrl();
  if (!base) return normalized;
  return new URL(normalized, base).toString();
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
  const description = clip(input.description);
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
