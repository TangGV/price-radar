import { Suspense } from "react";

import { CompareView } from "@/components/compare-view";
import { JsonLd } from "@/components/json-ld";
import { LoadingBlock } from "@/components/states";
import { breadcrumbJsonLd, jsonLdGraph } from "@/lib/jsonld";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "三列价格对照",
  description: "并排看官方订阅标价、写明质保的代充，以及任意有货报价。没有合格官方月费时，官方那一列留空，不用卡网价代替。",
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
