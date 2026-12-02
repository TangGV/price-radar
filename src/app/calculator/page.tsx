import { CalculatorView } from "@/components/calculator-view";
import { JsonLd } from "@/components/json-ld";
import { breadcrumbJsonLd, jsonLdGraph } from "@/lib/jsonld";
import { pageMetadata } from "@/lib/seo";
import { loadCodingPlans, loadOfficialModels, loadRelayQuotes } from "@/lib/server-catalog";

/** Reads the live catalog (PostgreSQL in production); never bake a build-time snapshot. */
export const dynamic = "force-dynamic";

export const metadata = pageMetadata({
  title: "用量成本估算",
  description: "用公开的每百万 token 现金价估算调用成本。额度价不会被折成官方现金价。估算不是账单。",
  path: "/calculator",
});

export default async function Page() {
  const [models, plans, relays] = await Promise.all([
    loadOfficialModels(),
    loadCodingPlans(),
    loadRelayQuotes({ kind: "blended_ratio" }),
  ]);
  return (
    <>
      <JsonLd data={jsonLdGraph([breadcrumbJsonLd([{ name: "比价雷达", path: "/" }, { name: "成本计算", path: "/calculator" }])])} />
        <CalculatorView initialModels={models} initialPlans={plans} initialRelays={relays} />
    </>
  );
}
