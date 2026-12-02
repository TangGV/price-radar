import { Suspense } from "react";

import { JsonLd } from "@/components/json-ld";
import { OfficialPricesView } from "@/components/official-prices-view";
import { LoadingBlock } from "@/components/states";
import { breadcrumbJsonLd, jsonLdGraph } from "@/lib/jsonld";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "官方订阅标价",
  description: "这里只收录厂商自己的订阅标价。目前没有合格来源，所以列表是空的。卡网代充价不会写进这一页。",
  path: "/official-prices",
});

export default function Page() {
  return (
    <>
      <JsonLd data={jsonLdGraph([breadcrumbJsonLd([{ name: "比价雷达", path: "/" }, { name: "官方订阅", path: "/official-prices" }])])} />
      <Suspense fallback={<div className="mx-auto max-w-6xl px-4 py-8"><LoadingBlock /></div>}>
        <OfficialPricesView />
      </Suspense>
    </>
  );
}
