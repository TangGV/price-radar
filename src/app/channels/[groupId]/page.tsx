import type { Metadata } from "next";

import { ChannelDetail } from "@/components/channel-detail";
import { JsonLd } from "@/components/json-ld";
import { findInIndex, loadCatalogIndex } from "@/lib/catalog-index";
import { breadcrumbJsonLd, jsonLdGraph } from "@/lib/jsonld";
import { findChannelGroup } from "@/lib/public-catalog";
import { pageMetadata } from "@/lib/seo";
import { loadChannelGroups, loadChannelListings } from "@/lib/server-catalog";

const EMPTY_INDEX = { generatedAt: "2026-11-30T00:00:00.000Z", channelGroups: [], relays: [], officialPlans: [] };

export async function generateMetadata({ params }: { params: Promise<{ groupId: string }> }): Promise<Metadata> {
  const { groupId } = await params;
  const index = await loadCatalogIndex(EMPTY_INDEX);
  const entry = findInIndex(index, "channel", groupId);
  if (entry) {
    return pageMetadata({
      title: `${entry.name} 卡网报价`,
      description: `${entry.subtitle ?? entry.name} 的卡网库存价，带来源和观察时间。这是第三方库存价，不是官方订阅月费，也不能在本站下单。`,
      path: `/channels/${entry.id}`,
    });
  }
  const fixture = findChannelGroup(groupId);
  if (!fixture) {
    return pageMetadata({
      title: "未找到卡网商品组",
      description: "这一组不在当前目录里。比价雷达不出售卡网商品，也不代充。",
      path: `/channels/${groupId}`,
      index: false,
    });
  }
  return pageMetadata({
    title: fixture.name,
    description: `${fixture.subtitle} 示例报价，标着 SAMPLE，不是实时库存，也不能在本站下单。`,
    path: `/channels/${fixture.id}`,
    index: false,
  });
}

export default async function Page({ params }: { params: Promise<{ groupId: string }> }) {
  const { groupId } = await params;
  const [summary, listings] = await Promise.all([
    loadChannelGroups({ groupId, pageSize: "5" }),
    loadChannelListings(groupId),
  ]);
  return (
    <>
      <ChannelSeo groupId={groupId} name={summary.items[0]?.name} />
      <ChannelDetail initialSummary={summary} initialListings={listings} />
    </>
  );
}

function ChannelSeo({ groupId, name }: { groupId: string; name?: string }) {
  return (
    <JsonLd
      data={jsonLdGraph([
        breadcrumbJsonLd([
          { name: "比价雷达", path: "/" },
          { name: "卡网订阅", path: "/channels" },
          { name: name ?? "卡网商品", path: `/channels/${groupId}` },
        ]),
      ])}
    />
  );
}
