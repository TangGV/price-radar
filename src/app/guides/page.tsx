import Link from "next/link";

import { JsonLd } from "@/components/json-ld";
import { PageIntro, Shell } from "@/components/page-intro";
import { guides } from "@/content/guides";
import { breadcrumbJsonLd, jsonLdGraph } from "@/lib/jsonld";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "购买前的路径说明",
  description: "解释官方订阅、卡网、官方 API 和中转怎么选，以及成品号和质保风险。不提供代充或绕过风控的步骤。",
  path: "/guides",
});

export default function GuidesPage() {
  return (
    <Shell>
      <JsonLd data={jsonLdGraph([breadcrumbJsonLd([{ name: "比价雷达", path: "/" }, { name: "购买指南", path: "/guides" }])])} />
      <PageIntro eyebrow="指南" title="掏钱前先把路径看懂">
        这些文章解释口径和风险，不提供下单、改登录态或绕过风控的步骤。价格例子都在各个模块的示例数据里。
      </PageIntro>
      <div className="grid gap-3 md:grid-cols-2">
        {guides.map((guide) => (
          <Link key={guide.slug} href={`/guides/${guide.slug}`} className="rounded-2xl border p-4 hover:bg-muted/50">
            <h2 className="font-semibold">{guide.title}</h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">{guide.summary}</p>
            <p className="mt-2 text-xs text-muted-foreground">更新于 {guide.updated}</p>
          </Link>
        ))}
      </div>
    </Shell>
  );
}
