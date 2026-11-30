import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { PageIntro, Shell } from "@/components/page-intro";
import { getGuide, guides } from "@/content/guides";
import { JsonLd } from "@/components/json-ld";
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
      <p className="mb-3 text-sm"><Link href="/guides" className="underline">全部指南</Link></p>
      <PageIntro eyebrow={`更新于 ${guide.updated}`} title={guide.title}>{guide.summary}</PageIntro>
      <article className="max-w-3xl space-y-4 text-sm leading-7">
        {guide.blocks.map((block, index) => {
          if (block.type === "h2") return <h2 key={index} className="pt-2 text-lg font-semibold">{block.text}</h2>;
          if (block.type === "ul") return (
            <ul key={index} className="list-disc space-y-1 pl-5">
              {block.items?.map((item) => <li key={item}>{item}</li>)}
            </ul>
          );
          if (block.type === "callout") return (
            <aside key={index} className={`rounded-2xl border p-4 ${block.tone === "warn" ? "border-amber-700/40 bg-amber-100 dark:bg-amber-950/40" : "bg-muted/40"}`}>
              <p className="font-medium">{block.title}</p>
              <p className="mt-1 text-muted-foreground">{block.text}</p>
            </aside>
          );
          return <p key={index}>{block.text}</p>;
        })}
      </article>
    </Shell>
  );
}
