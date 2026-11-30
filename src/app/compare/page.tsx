import { Suspense } from "react";

import { CompareView } from "@/components/compare-view";
import { JsonLd } from "@/components/json-ld";
import { LoadingBlock } from "@/components/states";
import { breadcrumbJsonLd, jsonLdGraph } from "@/lib/jsonld";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "官方、可靠渠道与任意渠道",
  description: "把官方地区价、口径较清楚的代充，以及任意有货报价并排。任意渠道往往包含成品号。数字来自示例数据，不是收银台。",
  path: "/compare",
});

export default function Page() {
  return (
    <>
      <JsonLd data={jsonLdGraph([breadcrumbJsonLd([{ name: "比价雷达", path: "/" }, { name: "三列对照", path: "/compare" }])])} />
      <Suspense fallback={<div className="mx-auto max-w-6xl px-4 py-8"><LoadingBlock /></div>}>
        <CompareView />
      </Suspense>
    </>
  );
}
