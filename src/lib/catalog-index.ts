import type { CatalogIndex } from "./types";

/**
 * Metadata and sitemap need the catalog index without the full price payload.
 * Every adapter exposes it through PriceDataSource.getIndex().
 */
export async function loadCatalogIndex(fallback: CatalogIndex): Promise<CatalogIndex> {
  try {
    const { getPriceDataSource } = await import("./mock-source");
    const index = await getPriceDataSource().getIndex();
    if (index.channelGroups.length === 0 && index.relays.length === 0 && index.officialPlans.length === 0) {
      return fallback;
    }
    return index;
  } catch (error) {
    console.error("读取目录索引失败，改用内置列表。", error instanceof Error ? error.message : "error");
    return fallback;
  }
}

export function findInIndex(index: CatalogIndex, kind: "channel" | "relay" | "plan", id: string) {
  const list = kind === "channel" ? index.channelGroups : kind === "relay" ? index.relays : index.officialPlans;
  return list.find((entry) => entry.id === id) ?? null;
}
