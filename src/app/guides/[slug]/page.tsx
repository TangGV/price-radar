import { AlertTriangleIcon, ArrowLeftIcon, InfoIcon } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { JsonLd } from "@/components/json-ld";
import { PageIntro, Shell } from "@/components/page-intro";
import { getGuide, guides } from "@/content/guides";
import { breadcrumbJsonLd, jsonLdGraph } from "@/lib/jsonld";
import { pageMetadata } from "@/lib/seo";

export function generateStaticParams() {
  return guides.map((guide) => ({ slug: guide.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const guide = getGuide(slug);
  if (!guide) {
    return pageMetadata({
      title: "未找到指南",
      description: "这篇说明不在目录里。",
      path: `/guides/${slug}`,
      index: false,
    });
  }
  return pageMetadata({
    title: guide.title,
    description: `${guide.summary} 比价雷达不代充、不收款。`,
    path: `/guides/${guide.slug}`,
  });
}

export default function GuidePage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<Shell><p className="text-sm text-muted-foreground">正在打开这篇指南。</p></Shell>}>
      <GuideBody params={params} />
    </Suspense>
  );
}

async function GuideBody({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const guide = getGuide(slug);
  if (!guide) notFound();
  return (
    <Shell>
      <JsonLd
        data={jsonLdGraph([
          breadcrumbJsonLd([
            { name: "比价雷达", path: "/" },
            { name: "购买指南", path: "/guides" },
            { name: guide.title, path: `/guides/${guide.slug}` },
          ]),
        ])}
      />
      <div className="mb-3">
        <Link
          href="/guides"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:text-primary"
        >
          <ArrowLeftIcon className="size-3.5" aria-hidden="true" />
          <span>返回全部指南</span>
        </Link>
      </div>
      <PageIntro eyebrow={`指南 · 更新于 ${guide.updated}`} title={guide.title}>
        {guide.summary}
      </PageIntro>
      <article className="card-surface max-w-3xl space-y-4 p-6 text-sm leading-7 sm:p-8">
        {guide.blocks.map((block, index) => {
          if (block.type === "h2") {
            return (
              <h2 key={index} className="border-t border-border/60 pt-4 text-lg font-bold tracking-tight text-foreground first:border-t-0 first:pt-0">
                {block.text}
              </h2>
            );
          }
          if (block.type === "ul") {
            return (
              <ul key={index} className="list-disc space-y-1.5 pl-5 text-foreground/90 marker:text-primary">
                {block.items?.map((item) => <li key={item}>{item}</li>)}
              </ul>
            );
          }
          if (block.type === "callout") {
            const warn = block.tone === "warn";
            return (
              <aside
                key={index}
                className={`flex items-start gap-3 rounded-xl border p-4 ${
                  warn
                    ? "border-amber-500/35 bg-amber-500/10 text-amber-950 dark:text-amber-100"
                    : "border-primary/25 bg-primary/[0.06] text-foreground"
                }`}
              >
                {warn ? (
                  <AlertTriangleIcon className="mt-0.5 size-4 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden="true" />
                ) : (
                  <InfoIcon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                )}
                <div>
                  <p className="font-bold">{block.title}</p>
                  <p className="mt-1 text-xs leading-6 opacity-90 sm:text-sm">{block.text}</p>
                </div>
              </aside>
            );
          }
          return <p key={index} className="text-foreground/90">{block.text}</p>;
        })}
      </article>
    </Shell>
  );
}
