import { Suspense } from "react";

import { JsonLd } from "@/components/json-ld";
import { RelaysView } from "@/components/relays-view";
import { LoadingBlock } from "@/components/states";
import { breadcrumbJsonLd, jsonLdGraph } from "@/lib/jsonld";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "中转 API 与额度价",
  description: "最低渠道按每百万 token 的美元标价单列。USD_CREDIT 和 CNY_CREDIT 是站内额度，不能当成更便宜的官方美元现金价。",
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
