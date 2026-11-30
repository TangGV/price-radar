import { Suspense } from "react";

import { JsonLd } from "@/components/json-ld";
import { OfficialApiView } from "@/components/official-api-view";
import { LoadingBlock } from "@/components/states";
import { breadcrumbJsonLd, jsonLdGraph } from "@/lib/jsonld";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "官方 API 与订阅额度",
  description: "分开看官方 token 的输入、输出、缓存价，以及网页订阅和 Coding Plan 的月费与额度。网页会员不是 API token，也不能在这里充值。",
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
