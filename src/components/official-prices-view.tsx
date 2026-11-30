"use client";

import Link from "next/link";

import { FreshnessBadge, SampleMark } from "@/components/marks";
import { Money, useNow } from "@/components/money";
import { PageIntro, Shell } from "@/components/page-intro";
import { useCurrency } from "@/components/providers";
import { EmptyBlock, ErrorBlock, LoadingBlock } from "@/components/states";
import { useApi } from "@/components/use-api";
import { useQueryPatch } from "@/components/use-query";
import { BARRIER_LABEL, CHANNEL_LABEL, FAMILY_LABEL, formatWhen } from "@/lib/labels";
import type { OfficialPlanSummary, Page, ProductFamily } from "@/lib/types";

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

  return (
    <Shell>
      <PageIntro eyebrow="官方订阅" title="各地区的官方标价">
        这里只放官网、App Store 和 Google Play 的公开标价。人民币按同一条示例汇率换算，不加税、不加卡费。资格促销和过期低价不参与最低价。低价区通常还要境外卡和对应地区环境。
      </PageIntro>
      <p className="mb-3 text-xs text-muted-foreground">汇率 {fx ? `${fx.rate} · ${fx.asOf} · ${fx.source}` : "加载中"}</p>
      <div className="mb-4 flex flex-wrap gap-2">
        <Chip active={!product} onClick={() => set({ product: null })}>全部</Chip>
        {PRODUCTS.map((item) => (
          <Chip key={item} active={product === item} onClick={() => set({ product: product === item ? null : item })}>{FAMILY_LABEL[item]}</Chip>
        ))}
        <Chip active={includeStale} onClick={() => set({ includeStale: includeStale ? null : "1" })}>包含过期</Chip>
      </div>
      {includeStale ? <p className="mb-3 text-sm text-destructive">过期报价正在参与最低价，不要当成可买价。</p> : null}
      {state.status === "loading" ? <LoadingBlock /> : null}
      {state.status === "error" ? <ErrorBlock message={state.error || "加载失败"} onRetry={state.reload} /> : null}
      {state.status === "ready" && state.data?.items.length === 0 ? <EmptyBlock title="没有套餐" body="换一个产品筛选。" /> : null}
      <div className="grid gap-3">
        {state.data?.items.map((plan) => (
          <article key={plan.id} className="rounded-2xl bg-card p-4 ring-1 ring-foreground/10">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs text-muted-foreground">{plan.vendor} · {plan.cycle === "monthly" ? "月付" : "年付"}</p>
                <h2 className="text-lg font-semibold">{plan.name}</h2>
              </div>
              <SampleMark />
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <div>
                <p className="text-xs text-muted-foreground">最低合格地区价</p>
                <p className="num text-xl font-semibold">{plan.lowest ? <Money cny={plan.lowest.cnyAmount} usd={plan.lowest.usdAmount} /> : "暂无"}</p>
                {plan.lowest ? <p className="text-sm">{plan.lowest.regionName} · {CHANNEL_LABEL[plan.lowest.channel]}</p> : null}
              </div>
              <div>
                <p className="text-xs text-muted-foreground">美国基准</p>
                <p className="num text-xl font-semibold"><Money usd={plan.usBaselineUsd} /></p>
                <p className="text-sm text-muted-foreground">{plan.lowest?.savingsVsUs != null && plan.lowest.savingsVsUs > 0 ? `最低价少 ${Math.round(plan.lowest.savingsVsUs * 100)}%` : "美国已是最低或无法比较"}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">门槛</p>
                <p className="text-sm">{plan.lowest?.barriers.map((item) => BARRIER_LABEL[item]).join(" · ") || "未单列"}</p>
                {plan.lowest ? <FreshnessBadge freshness={plan.lowest.freshness} /> : null}
                <p className="text-xs text-muted-foreground">{plan.lowest && now ? formatWhen(plan.lowest.updatedAt, now) : ""}</p>
              </div>
            </div>
            {plan.cheaperExcluded.length ? (
              <p className="mt-3 text-xs text-muted-foreground">更低但排除：{plan.cheaperExcluded.map((item) => `${item.usdAmount} 美元（${item.reasons[0]}）`).join("；")}</p>
            ) : null}
            <Link className="mt-3 inline-block text-sm underline" href={`/official-prices/${plan.id}`}>看 {plan.quoteCount} 个地区样本</Link>
          </article>
        ))}
      </div>
    </Shell>
  );
}

function Chip({ active, children, onClick }: { active: boolean; children: React.ReactNode; onClick: () => void }) {
  return <button type="button" aria-pressed={active} onClick={onClick} className={`rounded-full px-3 py-1 text-sm ${active ? "bg-primary text-primary-foreground" : "bg-muted"}`}>{children}</button>;
}
