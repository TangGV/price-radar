import type { Metadata } from "next";
import { Suspense } from "react";

import { JsonLd } from "@/components/json-ld";
import { OfficialPriceDetail } from "@/components/official-price-detail";
import { LoadingBlock } from "@/components/states";
import { breadcrumbJsonLd, jsonLdGraph } from "@/lib/jsonld";
import { getPriceDataSource } from "@/lib/mock-source";
import { findOfficialPlan } from "@/lib/public-catalog";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ planId: string }> }): Promise<Metadata> {
  const { planId } = await params;
  const plan = findOfficialPlan(planId);
  try {
    const quotes = await getPriceDataSource().listOfficialQuotes(planId);
    const sample = quotes.length === 0 || quotes.some((quote) => quote.sample);
    return pageMetadata({
      title: sample ? "官方订阅标价未发布" : `${plan?.name ?? "官方订阅"} 标价`,
      description: sample
        ? "比价雷达还没有合格的官方地区订阅月费。示例数字会标 SAMPLE。卡网代充价不会写在这里。"
        : `${plan?.name ?? "这条订阅"} 的标价带来源和观察时间。付款前请回源确认。`,
      path: `/official-prices/${plan?.id ?? planId}`,
      index: !sample,
    });
  } catch {
    return pageMetadata({
      title: "未找到官方套餐",
      description: "这个地址没有合格的官方订阅标价。比价雷达不销售订阅，也不用卡网价代替官方月费。",
      path: `/official-prices/${planId}`,
      index: false,
    });
  }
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
