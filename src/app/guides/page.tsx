import { ArrowRightIcon } from "lucide-react";
import Link from "next/link";

import { JsonLd } from "@/components/json-ld";
import { PageIntro, Shell } from "@/components/page-intro";
import { guides } from "@/content/guides";
import { breadcrumbJsonLd, jsonLdGraph } from "@/lib/jsonld";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "购买指南",
  description: "快速了解卡网、官方订阅、API 现金价与中转倍率口径及风险边界。",
  path: "/guides",
});

export default function GuidesPage() {
  return (
    <Shell>
      <JsonLd data={jsonLdGraph([breadcrumbJsonLd([{ name: "比价雷达", path: "/" }, { name: "购买指南", path: "/guides" }])])} />
      <PageIntro title="购买指南">
        快速看懂各渠道计价口径与常见风险。
      </PageIntro>
      <div className="grid gap-3 md:grid-cols-2">
        {guides.map((guide) => (
          <Link key={guide.slug} href={`/guides/${guide.slug}`} className="card-interactive group flex flex-col p-4">
            <div className="flex items-start justify-between gap-2">
              <h2 className="text-sm font-bold text-foreground transition-colors group-hover:text-primary sm:text-base">
                {guide.title}
              </h2>
              <ArrowRightIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden="true" />
            </div>
            <p className="mt-1.5 text-xs leading-5 text-muted-foreground">{guide.summary}</p>
          </Link>
        ))}
      </div>
    </Shell>
  );
}
