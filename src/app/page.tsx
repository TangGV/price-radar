import { Suspense } from "react";

import { HomeView } from "@/components/home-view";
import { JsonLd } from "@/components/json-ld";
import { LoadingBlock } from "@/components/states";
import { breadcrumbJsonLd, datasetJsonLd, jsonLdGraph, organizationJsonLd, webAppJsonLd, websiteJsonLd } from "@/lib/jsonld";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "比价雷达 · AI 订阅、卡网与 API 价格对照",
  description: "对照卡网库存、公开 API 现金价与中转报价，过滤缺货与过期低价。",
  path: "/",
  absoluteTitle: true,
});

export default function Page() {
  return (
    <>
      <JsonLd
        data={jsonLdGraph([
          websiteJsonLd(),
          organizationJsonLd(),
          datasetJsonLd(),
          webAppJsonLd(),
          breadcrumbJsonLd([{ name: "比价雷达", path: "/" }]),
        ])}
      />
      <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-6 sm:px-6"><LoadingBlock label="加载中…" /></div>}>
        <HomeView />
      </Suspense>
    </>
  );
}
