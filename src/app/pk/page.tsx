import { JsonLd } from "@/components/json-ld";
import { PkView } from "@/components/pk-view";
import { breadcrumbJsonLd, jsonLdGraph } from "@/lib/jsonld";
import { pageMetadata } from "@/lib/seo";
import { loadItems } from "@/lib/server-catalog";

/** Reads the live catalog (PostgreSQL in production); never bake a build-time snapshot. */
export const dynamic = "force-dynamic";

export const metadata = pageMetadata({
  title: "并排比较",
  description: "最多三列并排看卡网、API 现金价或额度报价。示例行会标 SAMPLE。额度单位保持原样，不能当成美元现金。",
  path: "/pk",
});

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const raw = typeof params.ids === "string" ? params.ids : Array.isArray(params.ids) ? params.ids.join(",") : "";
  const ids = raw.split(",").map((item) => item.trim()).filter(Boolean).slice(0, 3);
  const items = ids.length ? await loadItems(ids) : [];
  return (
    <>
      <JsonLd data={jsonLdGraph([breadcrumbJsonLd([{ name: "比价雷达", path: "/" }, { name: "并排 PK", path: "/pk" }])])} />
        <PkView initialItems={items} initialIds={ids} />
    </>
  );
}
