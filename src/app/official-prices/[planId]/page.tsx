import type { Metadata } from "next";
import { Suspense } from "react";

import { JsonLd } from "@/components/json-ld";
import { OfficialPriceDetail } from "@/components/official-price-detail";
import { LoadingBlock } from "@/components/states";
import { breadcrumbJsonLd, jsonLdGraph } from "@/lib/jsonld";
import { findOfficialPlan } from "@/lib/public-catalog";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ planId: string }> }): Promise<Metadata> {
  const { planId } = await params;
  const plan = findOfficialPlan(planId);
  if (!plan) {
    return pageMetadata({
      title: "未找到官方套餐",
      description: "这个套餐不在当前示例目录里。比价雷达不销售官方订阅。",
      path: `/official-prices/${planId}`,
      index: false,
    });
  }
  return pageMetadata({
    title: `${plan.name} 地区标价`,
    description: `${plan.vendor} ${plan.name} 的地区标价样本。人民币按示例汇率折算，不代表可购买的官方实时价格。`,
    path: `/official-prices/${plan.id}`,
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
  const plan = findOfficialPlan(planId);
  return (
    <JsonLd
      data={jsonLdGraph([
        breadcrumbJsonLd([
          { name: "比价雷达", path: "/" },
          { name: "官方订阅", path: "/official-prices" },
          { name: plan?.name ?? "官方地区价", path: `/official-prices/${planId}` },
        ]),
      ])}
    />
  );
}
