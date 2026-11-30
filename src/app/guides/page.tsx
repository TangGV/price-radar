import { ArrowRightIcon, BookOpenIcon } from "lucide-react";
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
      <PageIntro eyebrow="购买指南" title="掏钱前先把路径与风险看懂">
        这些指南解释各渠道的计价口径、常见坑点与质保边界，不提供下单、改登录态或绕过风控的操作步骤。
      </PageIntro>
      <div className="grid gap-4 md:grid-cols-2">
        {guides.map((guide, index) => (
          <Link key={guide.slug} href={`/guides/${guide.slug}`} className="card-interactive group flex flex-col p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <BookOpenIcon className="size-4" aria-hidden="true" />
              </span>
              <span className="font-mono text-xs text-muted-foreground">
                #{String(index + 1).padStart(2, "0")} · {guide.updated}
              </span>
            </div>
            <h2 className="mt-3 text-base font-bold text-foreground transition-colors group-hover:text-primary">
              {guide.title}
            </h2>
            <p className="mt-1.5 flex-1 text-sm leading-6 text-muted-foreground">{guide.summary}</p>
            <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-primary">
              <span>阅读全文</span>
              <ArrowRightIcon className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </span>
          </Link>
        ))}
      </div>
    </Shell>
  );
}
