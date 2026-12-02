import { ChannelsView } from "@/components/channels-view";
import { JsonLd } from "@/components/json-ld";
import { breadcrumbJsonLd, jsonLdGraph } from "@/lib/jsonld";
import { pageMetadata } from "@/lib/seo";
import { loadChannelGroups } from "@/lib/server-catalog";

/** Reads the live catalog (PostgreSQL in production); never bake a build-time snapshot. */
export const dynamic = "force-dynamic";

export const metadata = pageMetadata({
  title: "卡网订阅库存",
  description: "第三方卡网的代充、成品号和 CDK 标价。这是库存价，不是官方订阅月费，也不能在本站下单。示例行会标 SAMPLE。",
  path: "/channels",
});

export default async function Page() {
  const groups = await loadChannelGroups();
  return (
    <>
      <JsonLd data={jsonLdGraph([breadcrumbJsonLd([{ name: "比价雷达", path: "/" }, { name: "卡网订阅", path: "/channels" }])])} />
        <ChannelsView initialGroups={groups} />
    </>
  );
}
