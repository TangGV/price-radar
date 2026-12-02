import type { Metadata } from "next";
import { Suspense } from "react";

import { JsonLd } from "@/components/json-ld";
import { RelayDetail } from "@/components/relay-detail";
import { LoadingBlock } from "@/components/states";
import { findInIndex, loadCatalogIndex } from "@/lib/catalog-index";
import { breadcrumbJsonLd, jsonLdGraph } from "@/lib/jsonld";
import { findRelay } from "@/lib/public-catalog";
import { pageMetadata } from "@/lib/seo";

const EMPTY_INDEX = { generatedAt: "2026-11-30T00:00:00.000Z", channelGroups: [], relays: [], officialPlans: [] };

export async function generateMetadata({ params }: { params: Promise<{ relayId: string }> }): Promise<Metadata> {
  const { relayId } = await params;
  const index = await loadCatalogIndex(EMPTY_INDEX);
  const entry = findInIndex(index, "relay", relayId);
  if (entry) {
    return pageMetadata({
      title: `${entry.name} 渠道与额度报价`,
      description: `${entry.name} 的最低渠道每百万 token 美元标价和站内额度。额度不是现金，不能和官方美元价比谁更便宜。`,
      path: `/api-transit/${entry.id}`,
    });
  }
  const fixture = findRelay(relayId);
  if (!fixture) {
    return pageMetadata({
      title: "未找到中转来源",
      description: "这个来源不在当前目录里。比价雷达不出售 API 额度。",
      path: `/api-transit/${relayId}`,
      index: false,
    });
  }
  return pageMetadata({
    title: fixture.name,
    description: `${fixture.name} 的中转分组示例，标着 SAMPLE，不是充值入口。`,
    path: `/api-transit/${fixture.id}`,
    index: false,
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
  const index = await loadCatalogIndex(EMPTY_INDEX);
  const entry = findInIndex(index, "relay", relayId);
  const fixture = findRelay(relayId);
  const name = entry?.name ?? fixture?.name ?? "中转来源";
  return (
    <JsonLd
      data={jsonLdGraph([
        breadcrumbJsonLd([
          { name: "比价雷达", path: "/" },
          { name: "中转 API", path: "/api-transit" },
          { name, path: `/api-transit/${relayId}` },
        ]),
      ])}
    />
  );
}
