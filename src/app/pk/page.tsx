import { Suspense } from "react";

import { JsonLd } from "@/components/json-ld";
import { PkView } from "@/components/pk-view";
import { LoadingBlock } from "@/components/states";
import { breadcrumbJsonLd, jsonLdGraph } from "@/lib/jsonld";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "并排比较",
  description: "最多三列并排看卡网、API 现金价或额度报价。示例行会标 SAMPLE。额度单位保持原样，不能当成美元现金。",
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
