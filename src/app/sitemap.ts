import type { MetadataRoute } from "next";

import { sitemapEntries } from "@/lib/collected-index";
import { absoluteUrl } from "@/lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  return sitemapEntries().map((entry) => ({
    url: absoluteUrl(entry.path),
    lastModified: entry.lastModified ?? "2026-11-30",
    changeFrequency: entry.path === "/" ? "daily" : "daily",
    priority: entry.priority,
  }));
}
