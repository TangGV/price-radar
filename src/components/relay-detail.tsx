"use client";

import { ArrowLeftIcon, CalculatorIcon, ExternalLinkIcon, ScaleIcon } from "lucide-react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";

import {
  AvailabilityStat,
  DataMark,
  DisclosureMeter,
  FreshnessBadge,
  TierBadge,
  UpstreamBadge,
  formatQuoted,
} from "@/components/marks";
import { PageIntro, Shell } from "@/components/page-intro";
import { ReportDialog } from "@/components/report-dialog";
import { ErrorBlock, LoadingBlock } from "@/components/states";
import { useApi } from "@/components/use-api";
import { formatRatio } from "@/lib/labels";
import { findRelay } from "@/lib/public-catalog";
import type { Page, RelayQuote, RelayStationSummary } from "@/lib/types";
import { cn } from "@/lib/utils";

export function RelayDetail({ initialStation, initialQuotes }: { initialStation?: Page<RelayStationSummary> | null; initialQuotes?: Page<RelayQuote> | null } = {}) {
  const params = useParams<{ relayId: string }>();
  const sp = useSearchParams();
  const focus = sp.get("quote");
  const station = useApi<Page<RelayStationSummary>>(params.relayId ? `/api/v1/relays?view=stations&relayId=${params.relayId}&includeStale=1&pageSize=5` : null, initialStation ?? null);
  const quotes = useApi<Page<RelayQuote>>(params.relayId ? `/api/v1/relays?relayId=${params.relayId}&includeStale=1&pageSize=100` : null, initialQuotes ?? null);
  const info = station.data?.items[0];
  const known = params.relayId ? findRelay(params.relayId) : null;

  return (
    <Shell>
      <div className="mb-3">
        <Link
          href="/api-transit"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:text-primary"
        >
          <ArrowLeftIcon className="size-3.5" aria-hidden="true" />
          <span>返回中转 API 榜</span>
        </Link>
      </div>

      <PageIntro
        eyebrow="中转站点详情"
        title={info?.name ?? known?.name ?? "中转站"}
        aside={
          info?.url ? (
            <a
              className="inline-flex items-center gap-1.5 rounded-xl border border-border/80 bg-card px-3.5 py-2 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:text-primary"
              href={info.url}
              target="_blank"
              rel="noreferrer"
            >
              <span>访问示例原站</span>
              <ExternalLinkIcon className="size-3.5" aria-hidden="true" />
            </a>
          ) : null
        }
      >
        以下展示该示例站收录的全部模型分组与倍率口径。本站不出售额度，不为任何中转站做稳定性担保。
      </PageIntro>

      {/* Station Profile Grid */}
      {info ? (
        <dl className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="card-surface p-4">
            <dt className="text-[11px] font-medium text-muted-foreground">网关程序 & 评级</dt>
            <dd className="mt-1.5 flex items-center gap-2">
              <span className="text-sm font-bold text-foreground">{info.software}</span>
              <TierBadge tier={info.bestTier} />
            </dd>
          </div>
          <div className="card-surface p-4">
            <dt className="text-[11px] font-medium text-muted-foreground">站点披露分</dt>
            <dd className="mt-2">
              <DisclosureMeter score={info.disclosureScore} />
            </dd>
          </div>
          <div className="card-surface p-4">
            <dt className="text-[11px] font-medium text-muted-foreground">最低充值 & 余额有效期</dt>
            <dd className="mt-1 text-sm font-semibold text-foreground">
              {info.minTopupCny == null ? "未披露" : `¥${info.minTopupCny}`} · {info.balanceExpiry ?? "有效期未披露"}
            </dd>
          </div>
          <div className="card-surface p-4">
            <dt className="text-[11px] font-medium text-muted-foreground">退款政策</dt>
            <dd className="mt-1 text-xs leading-5 font-medium text-foreground">{info.refundPolicy ?? "未披露"}</dd>
          </div>
        </dl>
      ) : null}

      {station.status === "loading" || quotes.status === "loading" ? <LoadingBlock /> : null}
      {quotes.status === "error" ? <ErrorBlock message={quotes.error || "加载失败"} onRetry={quotes.reload} /> : null}

      <div className="grid gap-4 md:grid-cols-2">
        {quotes.data?.items.map((quote) => {
          const isFocused = focus === quote.id;
          return (
            <article
              key={quote.id}
              id={quote.id}
              className={cn(
                "card-surface flex flex-col p-5",
                isFocused && "border-2 border-primary ring-4 ring-primary/15",
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h2 className="text-base font-bold text-foreground">{quote.groupName}</h2>
                    <TierBadge tier={quote.tier} />
                    <UpstreamBadge upstream={quote.upstream} />
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{quote.modelName}</p>
                </div>
                <DataMark sample={quote.sample} provenance={quote.provenance} />
              </div>

              {quote.quoteKind && quote.quoteKind !== "blended_ratio" ? (
                <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/8 px-4 py-3">
                  <p className="text-[11px] font-medium text-amber-900 dark:text-amber-200">
                    {quote.quoteKind === "channel_usd_per_mtok" ? "最低渠道标价 · 不是综合倍率" : "站内额度 · 不是现金，不能和美元官价比谁更便宜"}
                  </p>
                  <p className="num mt-1 text-sm font-bold text-foreground">入 {formatQuoted(quote.inputQuote)}</p>
                  <p className="num text-sm font-semibold text-foreground">出 {formatQuoted(quote.outputQuote)}</p>
                  <p className="num text-xs text-muted-foreground">缓存读 {formatQuoted(quote.cacheReadQuote)} / 写 {formatQuoted(quote.cacheWriteQuote)}</p>
                </div>
              ) : (
              <div className="mt-4 flex flex-wrap items-baseline justify-between gap-3 rounded-xl border border-primary/20 bg-primary/[0.04] px-4 py-3">
                <div>
                  <p className="text-[11px] font-medium text-muted-foreground">综合倍率</p>
                  <p className="num mt-0.5 text-3xl font-bold tracking-tight text-primary">
                    {quote.blendedRatio == null ? (
                      <span className="text-base text-destructive">无法计算</span>
                    ) : (
                      formatRatio(quote.blendedRatio)
                    )}
                  </p>
                </div>
                <div className="text-right text-xs">
                  <p className="num font-mono font-semibold text-foreground">
                    充值 {formatRatio(quote.topupRatio)} × 模型 {formatRatio(quote.modelRatio)}
                  </p>
                  <p className="mt-0.5 text-muted-foreground">
                    {quote.ratioBasis === "official_cny" ? "国产人民币官价口径" : "官方美元口径"}
                  </p>
                </div>
              </div>
              )}

              <div className="mt-3.5 grid grid-cols-2 gap-2.5">
                <div className="kpi-tile">
                  <p className="text-[11px] text-muted-foreground">缓存倍率</p>
                  <p className="num mt-1 font-mono text-xs font-semibold text-foreground">
                    {quote.cacheDisclosed
                      ? `读 ${formatRatio(quote.cacheReadRatio)} / 写 ${formatRatio(quote.cacheWriteRatio)}`
                      : "未披露"}
                  </p>
                </div>
                <div className="kpi-tile">
                  <p className="text-[11px] text-muted-foreground">7 日可用率</p>
                  <div className="mt-0.5">
                    <AvailabilityStat availability={quote.availability7d} sampleSize={quote.sampleSize7d} />
                  </div>
                </div>
              </div>

              <div className="mt-3 flex-1">
                <p className="text-xs leading-5 text-muted-foreground">
                  {quote.missingFields.length ? (
                    <span className="text-amber-800 dark:text-amber-300">未披露字段：{quote.missingFields.join("、")}</span>
                  ) : (
                    <span className="text-emerald-700 dark:text-emerald-300">关键核验字段齐全</span>
                  )}
                </p>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3">
                <FreshnessBadge freshness={quote.freshness} compact />
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    className="inline-flex items-center gap-1 rounded-lg border border-primary/30 bg-primary/8 px-2.5 py-1 text-xs font-semibold text-primary hover:bg-primary hover:text-primary-foreground"
                    href={`/calculator?relay=${quote.id}`}
                  >
                    <CalculatorIcon className="size-3" aria-hidden="true" />
                    按这组估算
                  </Link>
                  <Link
                    className="inline-flex items-center gap-1 rounded-lg border border-border/80 bg-card px-2.5 py-1 text-xs font-semibold text-foreground hover:border-primary/40 hover:text-primary"
                    href={`/pk?ids=relay-quote:${quote.id}`}
                  >
                    <ScaleIcon className="size-3" aria-hidden="true" />
                    PK
                  </Link>
                  <ReportDialog targetType="relay_quote" targetId={quote.id} title={`${quote.stationName} ${quote.groupName}`} />
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </Shell>
  );
}
