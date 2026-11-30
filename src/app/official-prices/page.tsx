import { Suspense } from "react";

import { JsonLd } from "@/components/json-ld";
import { OfficialPricesView } from "@/components/official-prices-view";
import { LoadingBlock } from "@/components/states";
import { breadcrumbJsonLd, jsonLdGraph } from "@/lib/jsonld";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "官方订阅地区价",
  description: "对照 ChatGPT、Claude、Gemini、Grok 在官网、App Store 和 Google Play 的地区标价，并换成人民币。示例汇率不是实时牌价，也不能在这里付款。",
  path: "/official-prices",
});

export default function Page() {
  return (
    <>
      <JsonLd data={jsonLdGraph([breadcrumbJsonLd([{ name: "比价雷达", path: "/" }, { name: "官方订阅", path: "/official-prices" }])])} />
      <Suspense fallback={<div className="mx-auto max-w-6xl px-4 py-8"><LoadingBlock /></div>}>
        <OfficialPricesView />
      </Suspense>
    </>
  );
}
