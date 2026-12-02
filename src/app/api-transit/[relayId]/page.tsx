import type { Metadata } from "next";
import { Suspense } from "react";

import { JsonLd } from "@/components/json-ld";
import { RelayDetail } from "@/components/relay-detail";
import { LoadingBlock } from "@/components/states";
import { breadcrumbJsonLd, jsonLdGraph } from "@/lib/jsonld";
import { findCollectedRelay } from "@/lib/collected-index";
import { findRelay } from "@/lib/public-catalog";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ relayId: string }> }): Promise<Metadata> {
  const { relayId } = await params;
  const collected = findCollectedRelay(relayId);
  const relay = collected ?? findRelay(relayId);
  if (!relay) {
    return pageMetadata({
      title: "未找到中转站",
      description: "这个站点不在当前目录里。比价雷达不出售 API 额度。",
      path: `/api-transit/${relayId}`,
      index: false,
    });
  }
  return pageMetadata({
    title: relay.name,
    description: collected
      ? `${relay.name} 的渠道或额度报价来自公开 JSON。额度不是现金，也不是充值入口。`
      : `${relay.name} 的中转分组示例，用来看倍率和披露是否完整。不是充值入口，也不是该站的官方页面。`,
    path: `/api-transit/${relay.id}`,
    index: Boolean(collected),
  });
}

export default function Page({ params }: { params: Promise<{ relayId: string }> }) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-6xl px-4 py-8"><LoadingBlock /></div>}>
      <RelaySeo params={params} />
      <RelayDetail />
    </Suspense>
  );
}

async function RelaySeo({ params }: { params: Promise<{ relayId: string }> }) {
  const { relayId } = await params;
  const relay = findRelay(relayId);
  return (
    <JsonLd
      data={jsonLdGraph([
        breadcrumbJsonLd([
          { name: "比价雷达", path: "/" },
          { name: "中转 API", path: "/api-transit" },
          { name: relay?.name ?? "中转站", path: `/api-transit/${relayId}` },
        ]),
      ])}
    />
  );
}
