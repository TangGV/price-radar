import { Suspense } from "react";

import { HomeView } from "@/components/home-view";
import { JsonLd } from "@/components/json-ld";
import { LoadingBlock } from "@/components/states";
import { breadcrumbJsonLd, faqJsonLd, jsonLdGraph, webAppJsonLd, websiteJsonLd } from "@/lib/jsonld";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "比价雷达 · 官方订阅、卡网与 API 价格对照",
  description: "比价雷达把官方订阅、卡网、官方 API 和中转放在同一入口对照。不卖货、不收款。未接入真实数据源时，价格是示例数据，不能当成可买价格。",
  path: "/",
  absoluteTitle: true,
});

export default function Page() {
  return (
    <>
      <JsonLd
        data={jsonLdGraph([
          websiteJsonLd(),
          webAppJsonLd(),
          faqJsonLd(),
          breadcrumbJsonLd([{ name: "比价雷达", path: "/" }]),
        ])}
      />
      <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-8 sm:px-6"><LoadingBlock label="正在准备首页" /></div>}>
        <HomeView />
      </Suspense>
    </>
  );
}
