import { Suspense } from "react";

import { CalculatorView } from "@/components/calculator-view";
import { JsonLd } from "@/components/json-ld";
import { LoadingBlock } from "@/components/states";
import { breadcrumbJsonLd, jsonLdGraph } from "@/lib/jsonld";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "订阅与 token 成本估算",
  description: "用示例单价估算 token 月费，或查看订阅额度的月费。估算不是账单，也不能当成可购买价格。",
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
