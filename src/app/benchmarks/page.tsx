import { CheckIcon, ExternalLinkIcon, SparklesIcon } from "lucide-react";

import { JsonLd } from "@/components/json-ld";
import { PageIntro, Shell } from "@/components/page-intro";
import { benchmarks } from "@/content/benchmarks";
import { breadcrumbJsonLd, jsonLdGraph } from "@/lib/jsonld";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "数据来源与对标",
  description: "说明比价雷达的数据来源与设计差异。",
  path: "/benchmarks",
});

export default function BenchmarksPage() {
  return (
    <Shell>
      <JsonLd data={jsonLdGraph([breadcrumbJsonLd([{ name: "比价雷达", path: "/" }, { name: "来源说明", path: "/benchmarks" }])])} />
      <PageIntro title="来源与对标">
        公开价格参照站点与本站口径差异。
      </PageIntro>
      <div className="grid gap-3 md:grid-cols-2">
        {benchmarks.map((item) => (
          <article key={item.name} className="card-surface flex flex-col p-4">
            <h2 className="text-sm font-bold text-foreground sm:text-base">
              <a
                className="inline-flex items-center gap-1.5 transition-colors hover:text-primary hover:underline"
                href={item.url}
                target="_blank"
                rel="noreferrer"
              >
                <span>{item.name}</span>
                <ExternalLinkIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
              </a>
            </h2>
            <div className="mt-2.5 flex-1 space-y-2 text-xs leading-5">
              <div className="kpi-tile">
                <p className="flex items-center gap-1 font-semibold text-foreground">
                  <CheckIcon className="size-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  借鉴
                </p>
                <p className="mt-0.5 text-muted-foreground">{item.kept}</p>
              </div>
              <div className="kpi-tile border-primary/20 bg-primary/[0.035]">
                <p className="flex items-center gap-1 font-semibold text-primary">
                  <SparklesIcon className="size-3.5" aria-hidden="true" />
                  差异
                </p>
                <p className="mt-0.5 text-foreground/90">{item.changed}</p>
              </div>
            </div>
          </article>
        ))}
      </div>
    </Shell>
  );
}
