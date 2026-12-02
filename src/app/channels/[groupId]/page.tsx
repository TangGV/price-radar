import type { Metadata } from "next";
import { Suspense } from "react";

import { ChannelDetail } from "@/components/channel-detail";
import { JsonLd } from "@/components/json-ld";
import { LoadingBlock } from "@/components/states";
import { breadcrumbJsonLd, jsonLdGraph } from "@/lib/jsonld";
import { findCollectedChannelGroup } from "@/lib/collected-index";
import { findChannelGroup } from "@/lib/public-catalog";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ groupId: string }> }): Promise<Metadata> {
  const { groupId } = await params;
  const collected = findCollectedChannelGroup(groupId);
  const group = collected ?? findChannelGroup(groupId);
  if (!group) {
    return pageMetadata({
      title: "未找到卡网商品",
      description: "这一组不在当前目录里。比价雷达不出售卡网商品。",
      path: `/channels/${groupId}`,
      index: false,
    });
  }
  return pageMetadata({
    title: group.name,
    description: collected
      ? `${group.subtitle} 报价来自公开卡网 feed，不是官方订阅标价，也不能在本站下单。`
      : `${group.subtitle} 报价来自示例夹具，不是实时库存，也不能在本站下单。`,
    path: `/channels/${group.id}`,
    index: Boolean(collected),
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
  const group = findChannelGroup(groupId);
  return (
    <JsonLd
      data={jsonLdGraph([
        breadcrumbJsonLd([
          { name: "比价雷达", path: "/" },
          { name: "卡网订阅", path: "/channels" },
          { name: group?.name ?? "卡网商品", path: `/channels/${groupId}` },
        ]),
      ])}
    />
  );
}
