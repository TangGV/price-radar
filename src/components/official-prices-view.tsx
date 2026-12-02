"use client";

import { ArrowRightIcon, GlobeIcon, ShieldAlertIcon, TrendingDownIcon } from "lucide-react";
import Link from "next/link";

import { BarrierPills, FilterChip, FreshnessBadge, SampleMark, SectionNotice } from "@/components/marks";
import { Money, useNow } from "@/components/money";
import { PageIntro, Shell } from "@/components/page-intro";
import { useCurrency } from "@/components/providers";
import { EmptyBlock, ErrorBlock, LoadingBlock } from "@/components/states";
import { useApi } from "@/components/use-api";
import { useQueryPatch } from "@/components/use-query";
import { CHANNEL_LABEL, FAMILY_LABEL, formatWhen } from "@/lib/labels";
import type { MetaPayload, OfficialPlanSummary, Page, ProductFamily } from "@/lib/types";

const PRODUCTS: ProductFamily[] = ["chatgpt", "claude", "gemini", "grok"];

export function OfficialPricesView({ initialPlans, initialMeta }: { initialPlans?: Page<OfficialPlanSummary> | null; initialMeta?: MetaPayload | null } = {}) {
  const { sp, set } = useQueryPatch();
  const { fx } = useCurrency();
  const now = useNow();
  const product = sp.get("product") ?? "";
  const includeStale = sp.get("includeStale") === "1";
  const params = new URLSearchParams();
  if (product) params.set("product", product);
  if (includeStale) params.set("includeStale", "1");
  params.set("pageSize", "50");
  const state = useApi<Page<OfficialPlanSummary>>(`/api/v1/official-prices?${params.toString()}`, initialPlans ?? null);
  const meta = useApi<MetaPayload>("/api/v1/meta", initialMeta ?? null);

  return (
    <Shell>
      <PageIntro
        eyebrow="官方订阅"
        title="全球各地区官方标价与支付门槛"
        aside={
          <div className="kpi-tile text-right">
            <p className="text-[11px] text-muted-foreground">统一折算汇率</p>
            <p className="num font-mono text-sm font-bold text-foreground">
              {fx ? `1 USD = ¥${fx.rate}` : "加载中…"}
            </p>
              {fx ? (
                <p className="mt-1 flex items-center justify-end gap-1 text-[11px] text-muted-foreground">
                  {fx.asOf}
                  {fx.sample ? <SampleMark /> : null}
                </p>
              ) : null}
          </div>
        }
      >
        收录官网、App Store 与 Google Play 公开标价，按同一条汇率折算，不含税费与发卡行汇损。资格促销与过期低价自动排除，低价区请重点留意右侧支付门槛。
      </PageIntro>

      <div className="card-surface mb-5 flex flex-wrap items-center justify-between gap-2 p-3.5">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="按产品筛选">
          <FilterChip active={!product} onClick={() => set({ product: null })}>全部</FilterChip>
          {PRODUCTS.map((item) => (
            <FilterChip
              key={item}
              active={product === item}
              onClick={() => set({ product: product === item ? null : item })}
            >
              {FAMILY_LABEL[item]}
            </FilterChip>
          ))}
        </div>
        <FilterChip
          active={includeStale}
          tone="danger"
          onClick={() => set({ includeStale: includeStale ? null : "1" })}
        >
          {includeStale ? "已包含过期报价" : "包含过期样本"}
        </FilterChip>
      </div>

      {includeStale ? (
        <SectionNotice tone="danger" className="mb-4">
          过期报价当前正在参与最低价计算，请勿将过期样本当作当前可买价格。
        </SectionNotice>
      ) : null}

      {state.status === "loading" ? <LoadingBlock /> : null}
      {state.status === "error" ? <ErrorBlock message={state.error || "加载失败"} onRetry={state.reload} /> : null}
      {state.status === "ready" && state.data?.items.length === 0 ? (
        <EmptyBlock
          title={meta.data?.modules.officialPrices.mode === "empty" ? "官方地区订阅标价还是空的" : "没有匹配的官方套餐"}
          body={meta.data?.modules.officialPrices.mode === "empty" ? (meta.data.modules.officialPrices.note ?? "没有合格来源。") : "换一个产品筛选条件再看看。"}
        />
      ) : null}

      <div className="grid gap-4 md:grid-cols-2">
        {state.data?.items.map((plan) => {
          const savePct = plan.lowest?.savingsVsUs != null && plan.lowest.savingsVsUs > 0
            ? Math.round(plan.lowest.savingsVsUs * 100)
            : null;
          return (
            <article key={plan.id} className="card-interactive flex flex-col overflow-hidden p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-sky-500/12 px-2 py-0.5 text-xs font-semibold text-sky-700 dark:text-sky-300">
                      {plan.vendor}
                    </span>
                    <span className="text-xs text-muted-foreground">{plan.cycle === "monthly" ? "按月订阅" : "按年订阅"}</span>
                  </div>
                  <h2 className="mt-1.5 text-xl font-bold tracking-tight text-foreground">
                    <Link href={`/official-prices/${plan.id}`} className="transition-colors hover:text-primary">
                      {plan.name}
                    </Link>
                  </h2>
                </div>
                <SampleMark />
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="kpi-tile border-primary/25 bg-primary/[0.04]">
                  <div className="flex items-center justify-between gap-1">
                    <p className="text-xs font-semibold text-primary">最低合格地区价</p>
                    {savePct ? (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                        <TrendingDownIcon className="size-3" aria-hidden="true" />
                        省 {savePct}%
                      </span>
                    ) : null}
                  </div>
                  <p className="num mt-1.5 text-2xl font-bold text-foreground">
                    {plan.lowest ? <Money cny={plan.lowest.cnyAmount} usd={plan.lowest.usdAmount} /> : "暂无"}
                  </p>
                  {plan.lowest ? (
                    <p className="mt-1 flex items-center gap-1 text-xs font-medium text-foreground/80">
                      <GlobeIcon className="size-3 text-sky-500" aria-hidden="true" />
                      {plan.lowest.regionName} · {CHANNEL_LABEL[plan.lowest.channel]}
                    </p>
                  ) : null}
                </div>

                <div className="kpi-tile">
                  <p className="text-xs font-medium text-muted-foreground">美国官价基准</p>
                  <p className="num mt-1.5 text-2xl font-bold text-muted-foreground">
                    <Money usd={plan.usBaselineUsd} />
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {savePct ? `低价区约省 ${savePct}%` : "美国即最低或暂不可比"}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex-1 space-y-2.5">
                <div>
                  <p className="mb-1.5 text-[11px] font-medium text-muted-foreground">该低价区支付门槛</p>
                  <BarrierPills barriers={plan.lowest?.barriers ?? []} />
                </div>

                {plan.cheaperExcluded.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-destructive/20 bg-destructive/[0.04] px-3 py-2 text-xs">
                    <span className="inline-flex items-center gap-1 font-semibold text-destructive">
                      <ShieldAlertIcon className="size-3.5" aria-hidden="true" />
                      更低但排除：
                    </span>
                    {plan.cheaperExcluded.map((item) => (
                      <span key={item.quoteId} className="text-muted-foreground">
                        <span className="num font-semibold line-through">${item.usdAmount}</span> ({item.reasons[0]})
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-border/70 pt-3">
                <div className="flex items-center gap-2">
                  {plan.lowest ? <FreshnessBadge freshness={plan.lowest.freshness} compact /> : null}
                  {plan.lowest && now ? (
                    <span className="text-xs text-muted-foreground">{formatWhen(plan.lowest.updatedAt, now)}</span>
                  ) : null}
                </div>
                <Link
                  href={`/official-prices/${plan.id}`}
                  className="group inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                >
                  <span>对比 {plan.quoteCount} 个地区</span>
                  <ArrowRightIcon className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </Link>
              </div>
            </article>
          );
        })}
      </div>
    </Shell>
  );
}
