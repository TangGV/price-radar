import type { MetadataRoute } from "next";

import { indexablePaths } from "@/lib/public-catalog";
import { absoluteUrl } from "@/lib/seo";

const contentDate = "2026-11-30";

export default function sitemap(): MetadataRoute.Sitemap {
  return indexablePaths().map((entry) => ({
    url: absoluteUrl(entry.path),
    lastModified: contentDate,
    changeFrequency: entry.path === "/" ? "weekly" : "monthly",
    priority: entry.priority,
  }));
}
