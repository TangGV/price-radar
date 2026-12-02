import { Suspense } from "react";

import { JsonLd } from "@/components/json-ld";
import { OfficialApiView } from "@/components/official-api-view";
import { LoadingBlock } from "@/components/states";
import { breadcrumbJsonLd, jsonLdGraph } from "@/lib/jsonld";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "API 现金价",
  description: "按来源分开看厂商现金价、推理云现金价和 OpenRouter 同步价。同一模型不合并成一条官价。网页会员不是 API token。",
  path: "/official-api",
});

export default function Page() {
  return (
    <>
      <JsonLd data={jsonLdGraph([breadcrumbJsonLd([{ name: "比价雷达", path: "/" }, { name: "官方 API", path: "/official-api" }])])} />
      <Suspense fallback={<div className="mx-auto max-w-6xl px-4 py-8"><LoadingBlock /></div>}>
        <OfficialApiView />
      </Suspense>
    </>
  );
}
