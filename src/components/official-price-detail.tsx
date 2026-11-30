"use client";

import Link from "next/link";
import { useParams } from "next/navigation";

import { FreshnessBadge, SampleMark } from "@/components/marks";
import { Money, useNow } from "@/components/money";
import { PageIntro, Shell } from "@/components/page-intro";
import { ReportDialog } from "@/components/report-dialog";
import { ErrorBlock, LoadingBlock } from "@/components/states";
import { useApi } from "@/components/use-api";
import { BARRIER_LABEL, CHANNEL_LABEL, formatWhen } from "@/lib/labels";
import { findOfficialPlan } from "@/lib/public-catalog";
import type { OfficialQuote } from "@/lib/types";

export function OfficialPriceDetail() {
  const params = useParams<{ planId: string }>();
  const now = useNow();
  const state = useApi<{ items: OfficialQuote[] }>(params.planId ? `/api/v1/official-prices?view=regions&planId=${params.planId}` : null);
  const plan = params.planId ? findOfficialPlan(params.planId) : null;
  return (
    <Shell>
      <p className="mb-3 text-sm"><Link href="/official-prices" className="underline">返回官方订阅</Link></p>
      <PageIntro eyebrow="官方地区价" title={plan ? `${plan.name} 的地区标价` : "官方地区价"}>
        {plan ? `${plan.vendor} 的示例标价。` : ""}
        没标成可参与最低价的行，要么是资格促销，要么缺美元金额，要么已经过期。这些数字都是示例，不能在这里付款。
      </PageIntro>
      {state.status === "loading" ? <LoadingBlock /> : null}
      {state.status === "error" ? <ErrorBlock message={state.error || "加载失败"} onRetry={state.reload} /> : null}
      <div className="grid gap-3">
        {state.data?.items.map((quote) => (
          <article key={quote.id} className="rounded-2xl border p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold">{quote.regionName} · {CHANNEL_LABEL[quote.channel]}</h2>
              <SampleMark />
            </div>
            <p className="mt-2 text-xl font-semibold">{quote.usdAmount == null ? "缺少美元金额" : <Money usd={quote.usdAmount} />}</p>
            <p className="text-sm text-muted-foreground">当地标价 {quote.localAmount} {quote.localCurrency}</p>
            <p className="mt-2 text-sm">{quote.barriers.map((item) => BARRIER_LABEL[item]).join(" · ") || "门槛未单列"}</p>
            <p className="mt-2 text-sm">{quote.eligible ? "可参与最低价" : "不参与最低价"} · {quote.note}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <FreshnessBadge freshness={quote.freshness} />
              <span className="text-xs text-muted-foreground">{now ? formatWhen(quote.updatedAt, now) : ""}</span>
              <a className="text-sm underline" href={quote.sourceUrl} target="_blank" rel="noreferrer">示例来源</a>
              <ReportDialog targetType="official_plan" targetId={quote.planId} title={quote.regionName} />
            </div>
          </article>
        ))}
      </div>
    </Shell>
  );
}
