import { HomeView } from "@/components/home-view";
import { JsonLd } from "@/components/json-ld";
import { breadcrumbJsonLd, datasetJsonLd, faqJsonLd, jsonLdGraph, organizationJsonLd, webAppJsonLd, websiteJsonLd } from "@/lib/jsonld";
import { pageMetadata } from "@/lib/seo";
import { loadCompareBoard } from "@/lib/server-catalog";

/** Reads the live catalog (PostgreSQL in production); never bake a build-time snapshot. */
export const dynamic = "force-dynamic";

export const metadata = pageMetadata({
  title: "比价雷达 · AI 订阅、卡网与 API 价格对照",
  description: "比价雷达对照卡网库存、公开 API 现金价和中转额度。不卖货、不收款。官方地区月费没有合格来源时保持空白。额度价不是美元现金。示例数据会标 SAMPLE。",
  path: "/",
  absoluteTitle: true,
});

export default async function Page() {
  const board = await loadCompareBoard("chatgpt-plus");
  return (
    <>
      <JsonLd
        data={jsonLdGraph([
          websiteJsonLd(),
          organizationJsonLd(),
          datasetJsonLd(),
          webAppJsonLd(),
          faqJsonLd(),
          breadcrumbJsonLd([{ name: "比价雷达", path: "/" }]),
        ])}
      />
        <HomeView initialBoard={board} />
    </>
  );
}
