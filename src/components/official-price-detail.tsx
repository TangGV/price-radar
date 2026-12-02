"use client";

import { ArrowLeftIcon, CheckCircle2Icon, ExternalLinkIcon, GlobeIcon, SparklesIcon, XCircleIcon } from "lucide-react";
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

export function OfficialPriceDetail({ initialQuotes }: { initialQuotes?: OfficialQuote[] | null } = {}) {
  const params = useParams<{ planId: string }>();
  const now = useNow();
  const state = useApi<{ items: OfficialQuote[] }>(
    params.planId ? `/api/v1/official-prices?view=regions&planId=${params.planId}` : null,
    initialQuotes ? { items: initialQuotes } : null,
  );
  const plan = params.planId ? findOfficialPlan(params.planId) : null;

  const eligibleQuotes = (state.data?.items ?? []).filter((q) => q.eligible && q.usdAmount != null && q.freshness !== "stale");
  const winnerId = eligibleQuotes.length
    ? eligibleQuotes.reduce((best, cur) => ((cur.usdAmount ?? Infinity) < (best.usdAmount ?? Infinity) ? cur : best)).id
    : null;
  const usBaselineUsd = state.data?.items.find((q) => q.regionCode === "US")?.usdAmount ?? null;

  return (
    <Shell>
      <div className="mb-3">
        <Link
          href="/official-prices"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:text-primary"
        >
          <ArrowLeftIcon className="size-3.5" aria-hidden="true" />
          <span>返回官方订阅</span>
        </Link>
      </div>

      <PageIntro
        eyebrow="官方地区标价明细"
        title={state.data?.items.length ? `${plan?.name ?? "官方订阅"} · ${state.data.items.every((quote) => quote.sample) ? "示例标价" : "标价"}` : "没有这条官方订阅标价"}
        aside={
          plan && usBaselineUsd != null ? (
            <div className="kpi-tile text-right">
              <p className="text-[11px] text-muted-foreground">{plan.vendor} · 美国基准</p>
              <p className="num text-xl font-bold text-foreground">
                <Money usd={usBaselineUsd} />
              </p>
            </div>
          ) : null
        }
      >
        {state.data?.items.length
          ? state.data.items.every((quote) => quote.sample)
            ? "下面这些数字来自示例夹具，并标着 SAMPLE，不是厂商现行月费。"
            : "标价带来源和观察时间。付款前请回源确认，本站不代付。"
          : "这里没有合格的官方订阅标价。卡网代充价不会出现在这一页。"}
      </PageIntro>

      {state.status === "loading" ? <LoadingBlock /> : null}
      {state.status === "error" ? <ErrorBlock message={state.error || "加载失败"} onRetry={state.reload} /> : null}

      <div className="grid gap-3.5 md:grid-cols-2">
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
                "card-surface flex flex-col p-5",
                isWinner && "border-2 border-primary/50 bg-primary/[0.025]",
                excluded && "opacity-80",
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex size-8 items-center justify-center rounded-lg bg-sky-500/12 font-mono text-xs font-bold text-sky-700 dark:text-sky-300">
                    {quote.regionCode}
                  </span>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h2 className="font-bold text-foreground">{quote.regionName}</h2>
                      {isWinner ? (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-primary-foreground">
                          <SparklesIcon className="size-2.5" aria-hidden="true" />
                          最低合格区
                        </span>
                      ) : null}
                    </div>
                    <p className="flex items-center gap-1 text-xs text-muted-foreground">
                      <GlobeIcon className="size-3" aria-hidden="true" />
                      {CHANNEL_LABEL[quote.channel]}
                    </p>
                  </div>
                </div>
                <SampleMark />
              </div>

              <div className="mt-4 flex flex-wrap items-baseline justify-between gap-2 rounded-xl border border-border/70 bg-muted/40 px-4 py-3">
                <div>
                  <p className="text-[11px] text-muted-foreground">折算价</p>
                  <p className={cn("num text-2xl font-bold", excluded ? "text-muted-foreground line-through" : isWinner ? "text-primary" : "text-foreground")}>
                    {quote.usdAmount == null ? "缺美元金额" : <Money usd={quote.usdAmount} />}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] text-muted-foreground">当地原标价</p>
                  <p className="num font-mono text-sm font-semibold text-foreground">
                    {quote.localAmount} {quote.localCurrency}
                  </p>
                  {savingsPct && !excluded ? (
                    <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">比美区省 {savingsPct}%</span>
                  ) : null}
                </div>
              </div>

              <div className="mt-3.5 flex-1 space-y-2.5">
                <div>
                  <p className="mb-1.5 text-[11px] font-medium text-muted-foreground">支付门槛</p>
                  <BarrierPills barriers={quote.barriers} />
                </div>

                <div className="flex items-start gap-2 rounded-lg bg-muted/40 px-3 py-2 text-xs">
                  {quote.eligible && !excluded ? (
                    <CheckCircle2Icon className="mt-0.5 size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  ) : (
                    <XCircleIcon className="mt-0.5 size-3.5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                  )}
                  <p className="leading-5 text-muted-foreground">
                    <span className="font-semibold text-foreground">{quote.eligible && !excluded ? "可参与最低价" : "不参与最低价"}</span>
                    {quote.note ? ` · ${quote.note}` : ""}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3">
                <div className="flex items-center gap-2">
                  <FreshnessBadge freshness={quote.freshness} compact />
                  <span className="text-xs text-muted-foreground">{now ? formatWhen(quote.updatedAt, now) : ""}</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <a
                    className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                    href={quote.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <span>示例来源</span>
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
