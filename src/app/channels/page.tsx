import { Suspense } from "react";

import { ChannelsView } from "@/components/channels-view";
import { JsonLd } from "@/components/json-ld";
import { LoadingBlock } from "@/components/states";
import { breadcrumbJsonLd, jsonLdGraph } from "@/lib/jsonld";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "卡网订阅比价",
  description: "对照第三方卡网里的会员、成品号和 CDK。默认只看平台店，最低价只算有货且未过期的示例报价。本站不代充、不收款。",
  path: "/channels",
});

export default function Page() {
  return (
    <>
      <JsonLd data={jsonLdGraph([breadcrumbJsonLd([{ name: "比价雷达", path: "/" }, { name: "卡网订阅", path: "/channels" }])])} />
      <Suspense fallback={<div className="mx-auto max-w-6xl px-4 py-8"><LoadingBlock /></div>}>
        <ChannelsView />
      </Suspense>
    </>
  );
}
