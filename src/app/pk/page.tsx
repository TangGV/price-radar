import { Suspense } from "react";

import { JsonLd } from "@/components/json-ld";
import { PkView } from "@/components/pk-view";
import { LoadingBlock } from "@/components/states";
import { breadcrumbJsonLd, jsonLdGraph } from "@/lib/jsonld";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "套餐与模型并排比较",
  description: "最多把三项官方套餐、模型或中转分组放在一起比较。地址可以转发。比较的是示例口径，不是下单页。",
  path: "/pk",
});

export default function Page() {
  return (
    <>
      <JsonLd data={jsonLdGraph([breadcrumbJsonLd([{ name: "比价雷达", path: "/" }, { name: "并排 PK", path: "/pk" }])])} />
      <Suspense fallback={<div className="mx-auto max-w-6xl px-4 py-8"><LoadingBlock /></div>}>
        <PkView />
      </Suspense>
    </>
  );
}
