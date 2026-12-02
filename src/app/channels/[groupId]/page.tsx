import type { Metadata } from "next";
import { Suspense } from "react";

import { ChannelDetail } from "@/components/channel-detail";
import { JsonLd } from "@/components/json-ld";
import { LoadingBlock } from "@/components/states";
import { findInIndex, loadCatalogIndex } from "@/lib/catalog-index";
import { breadcrumbJsonLd, jsonLdGraph } from "@/lib/jsonld";
import { findChannelGroup } from "@/lib/public-catalog";
import { pageMetadata } from "@/lib/seo";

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

export default function Page({ params }: { params: Promise<{ groupId: string }> }) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-6xl px-4 py-8"><LoadingBlock /></div>}>
      <ChannelSeo params={params} />
      <ChannelDetail />
    </Suspense>
  );
}

async function ChannelSeo({ params }: { params: Promise<{ groupId: string }> }) {
  const { groupId } = await params;
  const index = await loadCatalogIndex(EMPTY_INDEX);
  const entry = findInIndex(index, "channel", groupId);
  const fixture = findChannelGroup(groupId);
  const name = entry?.name ?? fixture?.name ?? "卡网商品";
  return (
    <JsonLd
      data={jsonLdGraph([
        breadcrumbJsonLd([
          { name: "比价雷达", path: "/" },
          { name: "卡网订阅", path: "/channels" },
          { name, path: `/channels/${groupId}` },
        ]),
      ])}
    />
  );
}
