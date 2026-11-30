"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";

import { FreshnessBadge, SampleMark } from "@/components/marks";
import { PageIntro, Shell } from "@/components/page-intro";
import { ReportDialog } from "@/components/report-dialog";
import { ErrorBlock, LoadingBlock } from "@/components/states";
import { useApi } from "@/components/use-api";
import { TIER_LABEL, UPSTREAM_LABEL, formatPercent, formatRatio } from "@/lib/labels";
import { findRelay } from "@/lib/public-catalog";
import type { Page, RelayQuote, RelayStationSummary } from "@/lib/types";

export function RelayDetail() {
  const params = useParams<{ relayId: string }>();
  const sp = useSearchParams();
  const focus = sp.get("quote");
  const station = useApi<Page<RelayStationSummary>>(params.relayId ? `/api/v1/relays?view=stations&relayId=${params.relayId}&includeStale=1&pageSize=5` : null);
  const quotes = useApi<Page<RelayQuote>>(params.relayId ? `/api/v1/relays?relayId=${params.relayId}&includeStale=1&pageSize=50` : null);
  const info = station.data?.items[0];
  const known = params.relayId ? findRelay(params.relayId) : null;

  return (
    <Shell>
      <p className="mb-3 text-sm"><Link href="/api-transit" className="underline">返回中转榜</Link></p>
      <PageIntro eyebrow="中转站" title={info?.name ?? known?.name ?? "中转站"}>
        {info
          ? `${info.software}。退款：${info.refundPolicy ?? "未披露"}。余额有效期：${info.balanceExpiry ?? "未披露"}。原站：`
          : `${known?.software ?? "示例站"}。正在读取分组。这些倍率是示例，不是充值入口。`}
        {info ? (info.url ? <a className="underline" href={info.url}>示例链接</a> : "未披露。") : null}
        {info ? " 本站不出售额度。" : null}
      </PageIntro>
      {station.status === "loading" || quotes.status === "loading" ? <LoadingBlock /> : null}
      {quotes.status === "error" ? <ErrorBlock message={quotes.error || "加载失败"} onRetry={quotes.reload} /> : null}
      <div className="grid gap-3">
        {quotes.data?.items.map((quote) => (
          <article key={quote.id} id={quote.id} className={`rounded-2xl border p-4 ${focus === quote.id ? "ring-2 ring-primary" : ""}`}>
            <div className="flex justify-between gap-2">
              <div>
                <h2 className="font-semibold">{quote.groupName}</h2>
                <p className="text-sm text-muted-foreground">{quote.modelName}</p>
              </div>
              <SampleMark />
            </div>
            <p className="mt-2 text-2xl font-semibold">{quote.blendedRatio == null ? "综合倍率无法计算" : formatRatio(quote.blendedRatio)}</p>
            <p className="text-sm">充值 {formatRatio(quote.topupRatio)} × 模型 {formatRatio(quote.modelRatio)} · {quote.ratioBasis === "official_cny" ? "人民币官价口径" : "官方美元口径"}</p>
            <p className="mt-2 text-sm">缓存：{quote.cacheDisclosed ? `读 ${formatRatio(quote.cacheReadRatio)}，写 ${formatRatio(quote.cacheWriteRatio)}` : "未披露"}</p>
            <p className="text-sm">上游 {UPSTREAM_LABEL[quote.upstream]} · {TIER_LABEL[quote.tier]} · 可用率 {formatPercent(quote.availability7d)} · {quote.sampleSize7d == null ? "样本量未披露" : `样本 ${quote.sampleSize7d}`}</p>
            <p className="text-sm text-muted-foreground">{quote.missingFields.length ? `未披露：${quote.missingFields.join("、")}` : "这组关键字段都有"}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <FreshnessBadge freshness={quote.freshness} />
              <Link className="text-sm underline" href={`/calculator?relay=${quote.id}`}>按这组估算</Link>
              <Link className="text-sm underline" href={`/pk?ids=relay-quote:${quote.id}`}>PK</Link>
              <ReportDialog targetType="relay_quote" targetId={quote.id} title={`${quote.stationName} ${quote.groupName}`} />
            </div>
          </article>
        ))}
      </div>
    </Shell>
  );
}
