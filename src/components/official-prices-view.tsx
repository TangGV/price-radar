"use client";

import { ArrowRightIcon, GlobeIcon, ShieldAlertIcon, TrendingDownIcon } from "lucide-react";
import Link from "next/link";

import { BrandBadge, BrandIcon, resolveBrandKey } from "@/components/brand-icons";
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

export function OfficialPricesView() {
  const { sp, set } = useQueryPatch();
  const { fx } = useCurrency();
  const now = useNow();
  const product = sp.get("product") ?? "";
  const includeStale = sp.get("includeStale") === "1";
  const params = new URLSearchParams();
  if (product) params.set("product", product);
  if (includeStale) params.set("includeStale", "1");
  params.set("pageSize", "50");
  const state = useApi<Page<OfficialPlanSummary>>(`/api/v1/official-prices?${params.toString()}`);
  const meta = useApi<MetaPayload>("/api/v1/meta");

  return (
    <Shell>
      <PageIntro
        title="官方订阅"
        aside={
          fx ? (
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="num font-mono font-semibold text-foreground">$1 = ¥{fx.rate}</span>
              {fx.sample ? <SampleMark /> : null}
            </div>
          ) : null
        }
      >
        官网、App Store 与 Google Play 公开地区标价，不含税费。
      </PageIntro>

      <div className="card-surface mb-4 flex flex-wrap items-center justify-between gap-2 p-3">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="按产品筛选">
          <FilterChip active={!product} onClick={() => set({ product: null })}>全部</FilterChip>
          {PRODUCTS.map((item) => (
            <FilterChip
              key={item}
              active={product === item}
              onClick={() => set({ product: product === item ? null : item })}
            >
              <BrandIcon brand={resolveBrandKey({ family: item })} className="size-3" />
              {FAMILY_LABEL[item]}
            </FilterChip>
          ))}
        </div>
        <FilterChip
          active={includeStale}
          tone="danger"
          onClick={() => set({ includeStale: includeStale ? null : "1" })}
        >
          {includeStale ? "已含过期" : "含过期"}
        </FilterChip>
      </div>

      {includeStale ? (
        <SectionNotice tone="danger" className="mb-4">
          已包含过期样本，勿作当前价格。
        </SectionNotice>
      ) : null}

      {state.status === "loading" && !state.data ? <LoadingBlock /> : null}
      {state.status === "error" && !state.data ? <ErrorBlock message={state.error || "加载失败"} onRetry={state.reload} /> : null}
      {state.status === "ready" && state.data?.items.length === 0 ? (
        <EmptyBlock
          title={meta.data?.modules.officialPrices.mode === "empty" ? "暂无官方地区标价" : "无匹配套餐"}
          body={
            meta.data?.modules.officialPrices.mode === "empty"
              ? "当前未接入合格官方地区价格源，不以卡网代充价替代。"
              : "切换其他产品筛选查看。"
          }
        />
      ) : null}

      <div className="grid gap-3.5 md:grid-cols-2">
        {state.data?.items.map((plan) => {
          const savePct = plan.lowest?.savingsVsUs != null && plan.lowest.savingsVsUs > 0
            ? Math.round(plan.lowest.savingsVsUs * 100)
            : null;
          return (
            <article key={plan.id} className="card-interactive flex flex-col p-4 sm:p-5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2.5">
                  <BrandBadge brand={resolveBrandKey({ family: plan.product, name: plan.name, vendor: plan.vendor })} size="md" className="mt-0.5" />
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="rounded bg-sky-500/12 px-1.5 py-0.5 text-[11px] font-semibold text-sky-700 dark:text-sky-300">
                        {plan.vendor}
                      </span>
                      <span className="text-xs text-muted-foreground">{plan.cycle === "monthly" ? "按月" : "按年"}</span>
                    </div>
                    <h2 className="mt-1 text-lg font-bold tracking-tight text-foreground">
                      <Link href={`/official-prices/${plan.id}`} className="transition-colors hover:text-primary">
                        {plan.name}
                      </Link>
                    </h2>
                  </div>
                </div>
                {plan.sample ? <SampleMark /> : null}
              </div>

              <div className="mt-3 flex flex-wrap items-end justify-between gap-3 rounded-xl bg-muted/40 px-3.5 py-2.5 dark:bg-muted/25">
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-medium text-primary">最低地区价</span>
                    {savePct ? (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                        <TrendingDownIcon className="size-2.5" aria-hidden="true" />
                        省 {savePct}%
                      </span>
                    ) : null}
                  </div>
                  <p className="num mt-0.5 text-2xl font-bold text-foreground">
                    {plan.lowest ? <Money cny={plan.lowest.cnyAmount} usd={plan.lowest.usdAmount} /> : "暂无"}
                  </p>
                  {plan.lowest ? (
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                      <GlobeIcon className="size-3 text-sky-500" aria-hidden="true" />
                      {plan.lowest.regionName} · {CHANNEL_LABEL[plan.lowest.channel]}
                    </p>
                  ) : null}
                </div>
                <div className="text-right">
                  <p className="text-[11px] text-muted-foreground">美区官价</p>
                  <p className="num mt-0.5 text-base font-semibold text-muted-foreground">
                    <Money usd={plan.usBaselineUsd} />
                  </p>
                </div>
              </div>

              <div className="mt-3 flex-1 space-y-2">
                <BarrierPills barriers={plan.lowest?.barriers ?? []} />
                {plan.cheaperExcluded.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-destructive">
                    <ShieldAlertIcon className="size-3" aria-hidden="true" />
                    <span>已排除</span>
                    {plan.cheaperExcluded.map((item) => (
                      <span key={item.quoteId} className="rounded bg-destructive/8 px-1.5 py-0.5">
                        <span className="num line-through">${item.usdAmount}</span> ({item.reasons[0]})
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>

              <div className="mt-3 flex items-center justify-between gap-2 border-t border-border/60 pt-2.5 text-xs">
                <div className="flex items-center gap-2 text-muted-foreground">
                  {plan.lowest ? <FreshnessBadge freshness={plan.lowest.freshness} compact /> : null}
                  {plan.lowest && now ? <span>{formatWhen(plan.lowest.updatedAt, now)}</span> : null}
                </div>
                <Link
                  href={`/official-prices/${plan.id}`}
                  className="group inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                >
                  <span>{plan.quoteCount} 个地区</span>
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
