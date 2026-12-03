"use client";

import { ArrowLeftIcon, ExternalLinkIcon } from "lucide-react";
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

export function RelayDetail() {
  const params = useParams<{ relayId: string }>();
  const sp = useSearchParams();
  const focus = sp.get("quote");
  const station = useApi<Page<RelayStationSummary>>(params.relayId ? `/api/v1/relays?view=stations&relayId=${params.relayId}&includeStale=1&pageSize=5` : null);
  const quotes = useApi<Page<RelayQuote>>(params.relayId ? `/api/v1/relays?relayId=${params.relayId}&includeStale=1&pageSize=100` : null);
  const info = station.data?.items[0];
  const known = params.relayId ? findRelay(params.relayId) : null;

  const showProfile = Boolean(info && (info.minTopupCny != null || info.refundPolicy || info.bestTier !== "unmonitored"));

  return (
    <Shell>
      <div className="mb-2.5">
        <Link
          href="/api-transit"
          className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-primary"
        >
          <ArrowLeftIcon className="size-3.5" aria-hidden="true" />
          <span>中转 API</span>
        </Link>
      </div>

      <PageIntro
        title={info?.name ?? known?.name ?? "中转站"}
        aside={
          info?.url ? (
            <a
              className="inline-flex items-center gap-1.5 rounded-lg border border-border/80 bg-card px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:text-primary"
              href={info.url}
              target="_blank"
              rel="noreferrer"
            >
              <span>访问原站</span>
              <ExternalLinkIcon className="size-3.5" aria-hidden="true" />
            </a>
          ) : null
        }
      />

      {showProfile && info ? (
        <dl className="mb-5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="card-surface px-3.5 py-3">
            <dt className="text-[11px] text-muted-foreground">网关 / 评级</dt>
            <dd className="mt-1 flex items-center gap-2">
              <span className="text-sm font-bold text-foreground">{info.software}</span>
              <TierBadge tier={info.bestTier} />
            </dd>
          </div>
          <div className="card-surface px-3.5 py-3">
            <dt className="text-[11px] text-muted-foreground">披露分</dt>
            <dd className="mt-1.5">
              <DisclosureMeter score={info.disclosureScore} missing={info.missingFields} />
            </dd>
          </div>
          <div className="card-surface px-3.5 py-3">
            <dt className="text-[11px] text-muted-foreground">起充 / 有效期</dt>
            <dd className="mt-1 text-sm font-semibold text-foreground">
              {info.minTopupCny == null ? "—" : `¥${info.minTopupCny}`} · {info.balanceExpiry ?? "未披露"}
            </dd>
          </div>
          <div className="card-surface px-3.5 py-3">
            <dt className="text-[11px] text-muted-foreground">退款政策</dt>
            <dd className="mt-1 truncate text-xs font-medium text-foreground" title={info.refundPolicy ?? undefined}>
              {info.refundPolicy ?? "未披露"}
            </dd>
          </div>
        </dl>
      ) : null}

      {station.status === "loading" || quotes.status === "loading" ? <LoadingBlock /> : null}
      {quotes.status === "error" ? <ErrorBlock message={quotes.error || "加载失败"} onRetry={quotes.reload} /> : null}

      <div className="grid gap-3 md:grid-cols-2">
        {quotes.data?.items.map((quote) => {
          const isFocused = focus === quote.id;
          const isCredit = Boolean(quote.quoteKind && quote.quoteKind !== "blended_ratio");
          return (
            <article
              key={quote.id}
              id={quote.id}
              className={cn(
                "card-surface flex flex-col p-4",
                isFocused && "border-2 border-primary ring-4 ring-primary/12",
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h2 className="text-sm font-bold text-foreground">{quote.modelName}</h2>
                    {quote.tier !== "unmonitored" ? <TierBadge tier={quote.tier} /> : null}
                    {quote.upstream !== "undisclosed" ? <UpstreamBadge upstream={quote.upstream} /> : null}
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">{quote.groupName}</p>
                </div>
                <DataMark sample={quote.sample} provenance={quote.provenance} />
              </div>

              {isCredit ? (
                <div className="mt-3 rounded-xl bg-muted/40 px-3.5 py-2.5 dark:bg-muted/25">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="num text-base font-bold text-foreground">
                      入 {formatQuoted(quote.inputQuote)} / 出 {formatQuoted(quote.outputQuote)}
                    </span>
                    <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                      {quote.quoteKind === "channel_usd_per_mtok" ? "渠道价 / 1M" : "站内额度"}
                    </span>
                  </div>
                  {(quote.cacheReadQuote || quote.cacheWriteQuote) ? (
                    <p className="num mt-1 text-xs text-muted-foreground">
                      缓存 读 {formatQuoted(quote.cacheReadQuote)} / 写 {formatQuoted(quote.cacheWriteQuote)}
                    </p>
                  ) : null}
                </div>
              ) : (
                <div className="mt-3 flex items-baseline justify-between gap-2 rounded-xl bg-primary/[0.045] px-3.5 py-2.5">
                  <div>
                    <span className="num text-2xl font-bold text-primary">
                      {quote.blendedRatio == null ? (
                        <span className="text-sm text-destructive">无法计算</span>
                      ) : (
                        formatRatio(quote.blendedRatio)
                      )}
                    </span>
                    <span className="ml-1.5 text-[11px] text-muted-foreground">
                      {quote.ratioBasis === "official_cny" ? "国产口径" : "美元口径"}
                    </span>
                  </div>
                  <span className="num font-mono text-xs text-muted-foreground">
                    {formatRatio(quote.topupRatio)} × {formatRatio(quote.modelRatio)}
                  </span>
                </div>
              )}

              {(!isCredit || quote.availability7d != null) ? (
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-3">
                    {!isCredit ? (
                      <span className="text-muted-foreground">
                        缓存{" "}
                        <strong className="num font-mono text-foreground">
                          {quote.cacheDisclosed && (quote.cacheReadRatio != null || quote.cacheWriteRatio != null)
                            ? `${quote.cacheReadRatio != null ? formatRatio(quote.cacheReadRatio) : "—"}/${quote.cacheWriteRatio != null ? formatRatio(quote.cacheWriteRatio) : "—"}`
                            : "—"}
                        </strong>
                      </span>
                    ) : null}
                    {quote.availability7d != null ? (
                      <AvailabilityStat availability={quote.availability7d} sampleSize={quote.sampleSize7d} />
                    ) : null}
                  </div>
                  {!isCredit ? <DisclosureMeter score={quote.disclosureScore} missing={quote.missingFields} /> : null}
                </div>
              ) : null}

              <div className="mt-3 flex items-center justify-between gap-2 border-t border-border/60 pt-2.5 text-xs">
                <FreshnessBadge freshness={quote.freshness} compact />
                <ReportDialog targetType="relay_quote" targetId={quote.id} title={`${quote.stationName} ${quote.modelName}`} />
              </div>
            </article>
          );
        })}
      </div>
    </Shell>
  );
}
