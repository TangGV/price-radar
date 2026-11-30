import { Suspense } from "react";

import { JsonLd } from "@/components/json-ld";
import { SignalsView } from "@/components/signals-view";
import { LoadingBlock } from "@/components/states";
import { breadcrumbJsonLd, jsonLdGraph } from "@/lib/jsonld";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "论坛线索",
  description: "只读的论坛研究线索。不是官方价、卡网库存或中转倍率，也不进入默认可买最低价。",
  path: "/signals",
});

export default function Page() {
  return (
    <>
      <JsonLd data={jsonLdGraph([breadcrumbJsonLd([{ name: "比价雷达", path: "/" }, { name: "论坛线索", path: "/signals" }])])} />
      <Suspense fallback={<div className="mx-auto max-w-6xl px-4 py-8"><LoadingBlock /></div>}>
        <SignalsView />
      </Suspense>
    </>
  );
}
