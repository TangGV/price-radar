import { JsonLd } from "@/components/json-ld";
import { PageIntro, Shell } from "@/components/page-intro";
import { benchmarks } from "@/content/benchmarks";
import { breadcrumbJsonLd, jsonLdGraph } from "@/lib/jsonld";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "对标说明",
  description: "说明比价雷达参照了哪些公开比价站，保留了哪些口径，又改了什么。不是合作或背书页面。",
  path: "/benchmarks",
});

export default function BenchmarksPage() {
  return (
    <Shell>
      <JsonLd data={jsonLdGraph([breadcrumbJsonLd([{ name: "比价雷达", path: "/" }, { name: "对标说明", path: "/benchmarks" }])])} />
      <PageIntro eyebrow="对标说明" title="借鉴了什么，又改了什么">
        这些站点是信息架构和比价口径的参照。比价雷达不使用它们的标识，也不把它们的实时价格抄进示例数据。
      </PageIntro>
      <div className="grid gap-3">
        {benchmarks.map((item) => (
          <article key={item.name} className="rounded-2xl border p-4">
            <h2 className="font-semibold">
              <a className="underline" href={item.url} target="_blank" rel="noreferrer">{item.name}</a>
            </h2>
            <p className="mt-2 text-sm leading-6"><span className="font-medium">保留的想法：</span>{item.kept}</p>
            <p className="mt-1 text-sm leading-6"><span className="font-medium">做得不同的地方：</span>{item.changed}</p>
          </article>
        ))}
      </div>
    </Shell>
  );
}
