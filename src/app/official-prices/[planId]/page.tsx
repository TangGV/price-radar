import type { Metadata } from "next";
import { Suspense } from "react";

import { JsonLd } from "@/components/json-ld";
import { OfficialPriceDetail } from "@/components/official-price-detail";
import { LoadingBlock } from "@/components/states";
import { findInIndex, loadCatalogIndex } from "@/lib/catalog-index";
import { breadcrumbJsonLd, jsonLdGraph } from "@/lib/jsonld";
import { findOfficialPlan } from "@/lib/public-catalog";
import { pageMetadata } from "@/lib/seo";

const EMPTY_INDEX = { generatedAt: "2026-11-30T00:00:00.000Z", channelGroups: [], relays: [], officialPlans: [] };

export async function generateMetadata({ params }: { params: Promise<{ planId: string }> }): Promise<Metadata> {
  const { planId } = await params;
  const index = await loadCatalogIndex(EMPTY_INDEX);
  const entry = findInIndex(index, "plan", planId);
  if (entry && !entry.sample) {
    return pageMetadata({
      title: `${entry.name} 官方订阅标价`,
      description: `${entry.name} 的官方订阅标价，带来源和观察时间。付款前请回源确认。`,
      path: `/official-prices/${entry.id}`,
    });
  }
  return pageMetadata({
    title: "官方订阅标价未发布",
    description: "比价雷达还没有合格的官方订阅月费来源。卡网代充价不会写在这里。",
    path: `/official-prices/${planId}`,
    index: false,
  });
}

export default function Page({ params }: { params: Promise<{ planId: string }> }) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-6xl px-4 py-8"><LoadingBlock /></div>}>
      <PlanSeo params={params} />
      <OfficialPriceDetail />
    </Suspense>
  );
}

async function PlanSeo({ params }: { params: Promise<{ planId: string }> }) {
  const { planId } = await params;
  const index = await loadCatalogIndex(EMPTY_INDEX);
  const entry = findInIndex(index, "plan", planId);
  const plan = findOfficialPlan(planId);
  return (
    <JsonLd
      data={jsonLdGraph([
        breadcrumbJsonLd([
          { name: "比价雷达", path: "/" },
          { name: "官方订阅", path: "/official-prices" },
          { name: entry?.name ?? plan?.name ?? "官方订阅标价", path: `/official-prices/${planId}` },
        ]),
      ])}
    />
  );
}
