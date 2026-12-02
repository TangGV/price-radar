import { Suspense } from "react";

import { CalculatorView } from "@/components/calculator-view";
import { JsonLd } from "@/components/json-ld";
import { LoadingBlock } from "@/components/states";
import { breadcrumbJsonLd, jsonLdGraph } from "@/lib/jsonld";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "用量成本估算",
  description: "用公开的每百万 token 现金价估算调用成本。额度价不会被折成官方现金价。估算不是账单。",
  path: "/calculator",
});

export default function Page() {
  return (
    <>
      <JsonLd data={jsonLdGraph([breadcrumbJsonLd([{ name: "比价雷达", path: "/" }, { name: "成本计算", path: "/calculator" }])])} />
      <Suspense fallback={<div className="mx-auto max-w-6xl px-4 py-8"><LoadingBlock /></div>}>
        <CalculatorView />
      </Suspense>
    </>
  );
}
