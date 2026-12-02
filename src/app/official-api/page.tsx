import { JsonLd } from "@/components/json-ld";
import { OfficialApiView } from "@/components/official-api-view";
import { breadcrumbJsonLd, jsonLdGraph } from "@/lib/jsonld";
import { pageMetadata } from "@/lib/seo";
import { loadMeta, loadOfficialModels } from "@/lib/server-catalog";

/** Reads the live catalog (PostgreSQL in production); never bake a build-time snapshot. */
export const dynamic = "force-dynamic";

export const metadata = pageMetadata({
  title: "API 现金价",
  description: "按来源分开看厂商现金价、推理云现金价和 OpenRouter 同步价。同一模型不合并成一条官价。网页会员不是 API token。",
  path: "/official-api",
});

export default async function Page() {
  const [models, meta] = await Promise.all([loadOfficialModels(), loadMeta()]);
  return (
    <>
      <JsonLd data={jsonLdGraph([breadcrumbJsonLd([{ name: "比价雷达", path: "/" }, { name: "官方 API", path: "/official-api" }])])} />
        <OfficialApiView initialModels={models} initialMeta={meta} />
    </>
  );
}
