import { Suspense } from "react";

import { JsonLd } from "@/components/json-ld";
import { RelaysView } from "@/components/relays-view";
import { LoadingBlock } from "@/components/states";
import { breadcrumbJsonLd, jsonLdGraph } from "@/lib/jsonld";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "中转 API 倍率对照",
  description: "按模型分组对照充值倍率、模型倍率和综合倍率，并标出未披露字段。这里不出售 API 额度。示例倍率不能当成可充值价格。",
  path: "/api-transit",
});

export default function Page() {
  return (
    <>
      <JsonLd data={jsonLdGraph([breadcrumbJsonLd([{ name: "比价雷达", path: "/" }, { name: "中转 API", path: "/api-transit" }])])} />
      <Suspense fallback={<div className="mx-auto max-w-6xl px-4 py-8"><LoadingBlock /></div>}>
        <RelaysView />
      </Suspense>
    </>
  );
}
