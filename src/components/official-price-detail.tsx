"use client";

import { ArrowLeftIcon, ExternalLinkIcon, GlobeIcon, SparklesIcon, XCircleIcon } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";

import { BarrierPills, FreshnessBadge, SampleMark } from "@/components/marks";
import { Money, useNow } from "@/components/money";
import { PageIntro, Shell } from "@/components/page-intro";
import { ReportDialog } from "@/components/report-dialog";
import { ErrorBlock, LoadingBlock } from "@/components/states";
import { useApi } from "@/components/use-api";
import { CHANNEL_LABEL, formatWhen } from "@/lib/labels";
import { findOfficialPlan } from "@/lib/public-catalog";
import type { OfficialQuote } from "@/lib/types";
import { cn } from "@/lib/utils";

export function OfficialPriceDetail() {
  const params = useParams<{ planId: string }>();
  const now = useNow();
  const state = useApi<{ items: OfficialQuote[] }>(params.planId ? `/api/v1/official-prices?view=regions&planId=${params.planId}` : null);
  const plan = params.planId ? findOfficialPlan(params.planId) : null;

  const eligibleQuotes = (state.data?.items ?? []).filter((q) => q.eligible && q.usdAmount != null && q.freshness !== "stale");
  const winnerId = eligibleQuotes.length
    ? eligibleQuotes.reduce((best, cur) => ((cur.usdAmount ?? Infinity) < (best.usdAmount ?? Infinity) ? cur : best)).id
    : null;
  const usBaselineUsd = state.data?.items.find((q) => q.regionCode === "US")?.usdAmount ?? null;

  return (
    <Shell>
      <div className="mb-2.5">
        <Link
          href="/official-prices"
          className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-primary"
        >
          <ArrowLeftIcon className="size-3.5" aria-hidden="true" />
          <span>官方订阅</span>
        </Link>
      </div>

      <PageIntro
        eyebrow={plan?.vendor}
        title={plan?.name ?? "官方订阅明细"}
        aside={
          usBaselineUsd != null ? (
            <div className="text-right text-xs text-muted-foreground">
              <span>美区基准 </span>
              <span className="num text-base font-bold text-foreground">
                <Money usd={usBaselineUsd} />
              </span>
            </div>
          ) : null
        }
      >
        {state.data?.items.length
          ? "按统一汇率折算，不含税费与汇损。"
          : "暂无合格的官方地区标价。"}
      </PageIntro>

      {state.status === "loading" ? <LoadingBlock /> : null}
      {state.status === "error" ? <ErrorBlock message={state.error || "加载失败"} onRetry={state.reload} /> : null}

      <div className="grid gap-3 md:grid-cols-2">
        {state.data?.items.map((quote) => {
          const isWinner = quote.id === winnerId;
          const excluded = !quote.eligible || quote.usdAmount == null || quote.freshness === "stale";
          const savingsPct =
            usBaselineUsd != null && quote.usdAmount != null && quote.usdAmount < usBaselineUsd
              ? Math.round(((usBaselineUsd - quote.usdAmount) / usBaselineUsd) * 100)
              : null;

          return (
            <article
              key={quote.id}
              className={cn(
                "card-surface flex flex-col p-4",
                isWinner && "border-2 border-primary/50 bg-primary/[0.025]",
                excluded && "opacity-75",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-8 items-center justify-center rounded-lg bg-sky-500/12 font-mono text-xs font-bold text-sky-700 dark:text-sky-300">
                    {quote.regionCode}
                  </span>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h2 className="text-sm font-bold text-foreground">{quote.regionName}</h2>
                      {isWinner ? (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-primary-foreground">
                          <SparklesIcon className="size-2.5" aria-hidden="true" />
                          最低
                        </span>
                      ) : null}
                    </div>
                    <p className="flex items-center gap-1 text-xs text-muted-foreground">
                      <GlobeIcon className="size-3" aria-hidden="true" />
                      {CHANNEL_LABEL[quote.channel]}
                    </p>
                  </div>
                </div>
                {quote.sample ? <SampleMark /> : null}
              </div>

              <div className="mt-3 flex items-baseline justify-between gap-2 rounded-xl bg-muted/40 px-3.5 py-2.5 dark:bg-muted/25">
                <div className="flex items-baseline gap-2">
                  <span className={cn("num text-2xl font-bold", excluded ? "text-muted-foreground line-through" : isWinner ? "text-primary" : "text-foreground")}>
                    {quote.usdAmount == null ? "—" : <Money usd={quote.usdAmount} />}
                  </span>
                  {savingsPct && !excluded ? (
                    <span className="rounded bg-emerald-500/12 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                      省 {savingsPct}%
                    </span>
                  ) : null}
                </div>
                <span className="num font-mono text-xs text-muted-foreground">
                  {quote.localAmount} {quote.localCurrency}
                </span>
              </div>

              <div className="mt-3 flex-1 space-y-2">
                <BarrierPills barriers={quote.barriers} />
                {excluded || quote.note ? (
                  <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
                    {excluded ? <XCircleIcon className="mt-0.5 size-3.5 shrink-0 text-amber-600" aria-hidden="true" /> : null}
                    <span>
                      {excluded ? "不参与最低价" : ""}
                      {excluded && quote.note ? " · " : ""}
                      {quote.note}
                    </span>
                  </p>
                ) : null}
              </div>

              <div className="mt-3 flex items-center justify-between gap-2 border-t border-border/60 pt-2.5 text-xs">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <FreshnessBadge freshness={quote.freshness} compact />
                  <span>{now ? formatWhen(quote.updatedAt, now) : ""}</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <a
                    className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                    href={quote.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <span>来源</span>
                    <ExternalLinkIcon className="size-3" aria-hidden="true" />
                  </a>
                  <ReportDialog targetType="official_plan" targetId={quote.planId} title={quote.regionName} />
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </Shell>
  );
}
