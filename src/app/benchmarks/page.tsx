import { CheckIcon, ExternalLinkIcon, SparklesIcon } from "lucide-react";

import { JsonLd } from "@/components/json-ld";
import { PageIntro, Shell } from "@/components/page-intro";
import { benchmarks } from "@/content/benchmarks";
import { breadcrumbJsonLd, jsonLdGraph } from "@/lib/jsonld";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "公开来源说明",
  description: "说明比价雷达参照了哪些公开价格站，以及哪些数字来自它们的 JSON。本站品牌是比价雷达，不是这些站点。",
  path: "/benchmarks",
});

export default function BenchmarksPage() {
  return (
    <Shell>
      <JsonLd data={jsonLdGraph([breadcrumbJsonLd([{ name: "比价雷达", path: "/" }, { name: "对标说明", path: "/benchmarks" }])])} />
      <PageIntro eyebrow="对标说明" title="借鉴了什么，又改了什么">
        这些站点是信息架构和比价口径的参照。比价雷达不使用它们的标识，也不把它们的实时价格抄进示例数据。
      </PageIntro>
      <div className="grid gap-4 md:grid-cols-2">
        {benchmarks.map((item) => (
          <article key={item.name} className="card-surface flex flex-col p-5">
            <h2 className="text-base font-bold text-foreground">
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
            <div className="mt-3.5 flex-1 space-y-2.5 text-xs leading-6 sm:text-sm">
              <div className="kpi-tile">
                <p className="flex items-center gap-1 text-xs font-semibold text-foreground">
                  <CheckIcon className="size-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  保留的想法
                </p>
                <p className="mt-1 text-muted-foreground">{item.kept}</p>
              </div>
              <div className="kpi-tile border-primary/20 bg-primary/[0.035]">
                <p className="flex items-center gap-1 text-xs font-semibold text-primary">
                  <SparklesIcon className="size-3.5" aria-hidden="true" />
                  做得不同的地方
                </p>
                <p className="mt-1 text-foreground/90">{item.changed}</p>
              </div>
            </div>
          </article>
        ))}
      </div>
    </Shell>
  );
}
