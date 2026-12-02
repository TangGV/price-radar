import { JsonLd } from "@/components/json-ld";
import { OfficialPricesView } from "@/components/official-prices-view";
import { breadcrumbJsonLd, jsonLdGraph } from "@/lib/jsonld";
import { pageMetadata } from "@/lib/seo";
import { loadMeta, loadOfficialPlans } from "@/lib/server-catalog";

/** Reads the live catalog (PostgreSQL in production); never bake a build-time snapshot. */
export const dynamic = "force-dynamic";

export const metadata = pageMetadata({
  title: "官方订阅标价",
  description: "这里只收录厂商自己的订阅标价。目前没有合格来源，所以列表是空的。卡网代充价不会写进这一页。",
  path: "/official-prices",
});

export default async function Page() {
  const [plans, meta] = await Promise.all([loadOfficialPlans(), loadMeta()]);
  return (
    <>
      <JsonLd data={jsonLdGraph([breadcrumbJsonLd([{ name: "比价雷达", path: "/" }, { name: "官方订阅", path: "/official-prices" }])])} />
        <OfficialPricesView initialPlans={plans} initialMeta={meta} />
    </>
  );
}
