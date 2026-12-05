import type { MetadataRoute } from "next";
import { connection } from "next/server";

import { loadCatalogIndex } from "@/lib/catalog-index";
import { guides } from "@/content/guides";
import { absoluteUrl, sitemapLastModified } from "@/lib/seo";

/** Generated per request so a collect run is reflected without a rebuild. */

const MAIN_PATHS = [
  { path: "/", priority: 1 },
  { path: "/channels", priority: 0.9 },
  { path: "/official-prices", priority: 0.8 },
  { path: "/official-api", priority: 0.9 },
  { path: "/api-transit", priority: 0.9 },
  { path: "/compare", priority: 0.7 },
  { path: "/calculator", priority: 0.6 },
  { path: "/pk", priority: 0.5 },
  { path: "/guides", priority: 0.7 },
  { path: "/benchmarks", priority: 0.4 },
];

/** Generated per request so a collect run is reflected without a rebuild. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const index = await loadCatalogIndex({ generatedAt: "2026-11-30T00:00:00.000Z", channelGroups: [], relays: [], officialPlans: [] });
  const guidesPaths = guides.map((guide) => ({
    path: `/guides/${guide.slug}`,
    priority: 0.6,
    lastModified: guide.updated,
  }));
  const mainPaths = MAIN_PATHS.map((entry) => {
    const lastModified = sitemapLastModified(entry.path, index.generatedAt);
    return { ...entry, ...(lastModified ? { lastModified } : {}) };
  });
  const entries: Array<{ path: string; priority: number; lastModified?: string }> = [
    ...mainPaths,
    ...index.channelGroups
      .filter((group) => !group.sample)
      .map((group) => ({ path: `/channels/${group.id}`, priority: 0.6, lastModified: index.generatedAt })),
    ...index.relays
      .filter((relay) => !relay.sample)
      .map((relay) => ({ path: `/api-transit/${relay.id}`, priority: 0.4, lastModified: index.generatedAt })),
    // Official plan detail pages stay out until a qualified subscription list price exists.
    ...guidesPaths,
  ];
  return entries.map((entry) => ({
    url: absoluteUrl(entry.path),
    ...(entry.lastModified ? { lastModified: entry.lastModified } : {}),
    changeFrequency: "daily",
    priority: entry.priority,
  }));
}
