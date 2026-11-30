"use client";

import { useEffect, useState } from "react";

import { Money } from "@/components/money";
import { PageIntro, Shell } from "@/components/page-intro";
import { useCurrency } from "@/components/providers";
import { ErrorBlock, LoadingBlock } from "@/components/states";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useApi } from "@/components/use-api";
import { useQueryPatch } from "@/components/use-query";
import { estimateMonthlyCost } from "@/lib/pricing";
import type { CodingPlan, OfficialModel, Page, RelayQuote } from "@/lib/types";

export function CalculatorView() {
  const { sp, set } = useQueryPatch();
  const { fx } = useCurrency();
  const models = useApi<Page<OfficialModel>>("/api/v1/official-api?pageSize=50");
  const plans = useApi<Page<CodingPlan>>("/api/v1/official-api?view=plans&pageSize=50");
  const relays = useApi<Page<RelayQuote>>("/api/v1/relays?includeStale=1&pageSize=50");
  const mode = sp.get("mode") === "plan" ? "plan" : "token";
  const modelId = sp.get("model") ?? "om-sonnet";
  const relayId = sp.get("relay") ?? "";
  const [inputTokens, setInputTokens] = useState(sp.get("in") ?? "1000000");
  const [outputTokens, setOutputTokens] = useState(sp.get("out") ?? "200000");
  const [hit, setHit] = useState(sp.get("hit") ?? "0.7");
  const [calls, setCalls] = useState(sp.get("calls") ?? "20");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      set({ in: inputTokens, out: outputTokens, hit, calls, model: modelId, relay: relayId || null, mode: mode === "token" ? null : "plan" });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [inputTokens, outputTokens, hit, calls, modelId, relayId, mode, set]);

  const model = models.data?.items.find((item) => item.id === modelId) ?? models.data?.items[0];
  const related = relays.data?.items.filter((item) => model && item.modelName === model.model) ?? [];
  const relay = related.find((item) => item.id === relayId) ?? null;
  const rate = fx?.rate ?? 7.15;
  const estimate = model
    ? estimateMonthlyCost({
        inputTokens: Number(inputTokens) || 0,
        outputTokens: Number(outputTokens) || 0,
        calls: Number(calls) || 0,
        cacheHitRate: Number(hit) || 0,
        officialInput: model.inputPerMTok,
        officialOutput: model.outputPerMTok,
        officialCacheRead: model.cacheReadPerMTok,
        officialCacheWrite: model.cacheWritePerMTok,
        cacheDisclosed: model.cacheDisclosed,
        usdCny: rate,
        relay: relay
          ? {
              topupRatio: relay.topupRatio,
              modelRatio: relay.modelRatio,
              blendedRatio: relay.blendedRatio,
              cacheReadRatio: relay.cacheReadRatio,
              cacheWriteRatio: relay.cacheWriteRatio,
              cacheDisclosed: relay.cacheDisclosed,
              ratioBasis: relay.ratioBasis,
            }
          : null,
      })
    : null;
  const plan = plans.data?.items.find((item) => item.id === (sp.get("plan") ?? "cp-chatgpt-plus")) ?? plans.data?.items[0];

  return (
    <Shell>
      <PageIntro eyebrow="成本计算" title="先选口径，再看一个月大概多少钱">
        Token 模式用官方每百万 token 的价格。若选了中转分组，月费约等于官方美元成本乘综合倍率。缓存倍率另算，没披露就不会假装有折扣。订阅模式只显示月费和额度，因为它不是 token 包。
      </PageIntro>
      <div className="mb-4 flex gap-2">
        <Chip active={mode === "token"} onClick={() => set({ mode: null })}>按 token</Chip>
        <Chip active={mode === "plan"} onClick={() => set({ mode: "plan" })}>按订阅额度</Chip>
      </div>
      {models.status === "error" ? <ErrorBlock message={models.error || "加载失败"} onRetry={models.reload} /> : null}
      {mode === "token" && models.status === "loading" ? <LoadingBlock /> : null}
      {mode === "token" && model && estimate ? (
        <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
          <form className="space-y-3 rounded-2xl border p-4" onSubmit={(event) => event.preventDefault()}>
            <Field label="官方模型">
              <select className="h-9 w-full rounded-lg border bg-background px-2" value={model.id} onChange={(event) => set({ model: event.target.value, relay: null })}>
                {models.data?.items.map((item) => <option key={item.id} value={item.id}>{item.model}</option>)}
              </select>
            </Field>
            <Field label="中转分组，可不选">
              <select className="h-9 w-full rounded-lg border bg-background px-2" value={relay?.id ?? ""} onChange={(event) => set({ relay: event.target.value || null })}>
                <option value="">只用官方价</option>
                {related.map((item) => <option key={item.id} value={item.id}>{item.stationName} · {item.groupName} · {item.blendedRatio == null ? "无法计算" : `${item.blendedRatio}x`}</option>)}
              </select>
            </Field>
            <Field label="每次输入 token"><Input inputMode="numeric" value={inputTokens} onChange={(event) => setInputTokens(event.target.value)} /></Field>
            <Field label="每次输出 token"><Input inputMode="numeric" value={outputTokens} onChange={(event) => setOutputTokens(event.target.value)} /></Field>
            <Field label="缓存命中率，0 到 1"><Input inputMode="decimal" value={hit} onChange={(event) => setHit(event.target.value)} /></Field>
            <Field label="每月调用次数"><Input inputMode="numeric" value={calls} onChange={(event) => setCalls(event.target.value)} /></Field>
          </form>
          <aside className="rounded-2xl bg-card p-4 ring-1 ring-foreground/10">
            <p className="text-sm text-muted-foreground">官方月费</p>
            <p className="text-3xl font-semibold">{estimate.officialCny == null ? "无法估算" : <Money cny={estimate.officialCny} />}</p>
            <p className="text-sm text-muted-foreground">{estimate.officialUsd == null ? "" : <>约 <Money usd={estimate.officialUsd} /></>}</p>
            {relay ? (
              <>
                <p className="mt-4 text-sm text-muted-foreground">按综合倍率的中转月费</p>
                <p className="text-3xl font-semibold">{estimate.relayCny == null ? "无法计算" : <Money cny={estimate.relayCny} />}</p>
                <p className="text-sm text-muted-foreground">含缓存修正：{estimate.adjustedRelayCny == null ? "未披露" : <Money cny={estimate.adjustedRelayCny} />}</p>
              </>
            ) : null}
            <p className="mt-4 text-sm leading-6">{estimate.formula}</p>
            {model.freshness === "stale" ? <p className="mt-2 text-sm text-destructive">这个官方单价已过期，估算不能当成可买价格。</p> : null}
            {estimate.warnings.map((item) => <p key={item} className="mt-2 text-sm text-amber-800 dark:text-amber-200">{item}</p>)}
            <p className="mt-3 text-xs text-muted-foreground">汇率 {rate}，日期 {fx?.asOf ?? "示例"}。SAMPLE。</p>
          </aside>
        </div>
      ) : null}
      {mode === "plan" ? (
        plans.status === "loading" ? <LoadingBlock /> : plan ? (
          <article className="max-w-xl rounded-2xl border p-4">
            <label className="text-sm" htmlFor="plan">套餐</label>
            <select id="plan" className="mt-1 h-9 w-full rounded-lg border bg-background px-2" value={plan.id} onChange={(event) => set({ plan: event.target.value })}>
              {plans.data?.items.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
            <p className="mt-4 text-3xl font-semibold">{plan.monthlyFee ? <Money cny={plan.monthlyFee.currency === "CNY" ? plan.monthlyFee.amount : null} usd={plan.monthlyFee.currency === "USD" ? plan.monthlyFee.amount : null} /> : "未披露"}<span className="text-base font-normal"> / 月</span></p>
            <ul className="mt-3 space-y-1 text-sm">
              <li>5 小时：{plan.quotas.window5h ?? "未披露"}</li>
              <li>每周：{plan.quotas.week ?? "未披露"}</li>
              <li>每月：{plan.quotas.month ?? "未披露"}</li>
            </ul>
            <p className="mt-3 text-sm text-amber-800 dark:text-amber-200">{plan.limits}</p>
          </article>
        ) : null
      ) : null}
    </Shell>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <Label>{label}</Label>
      {children}
    </div>
  );
}

function Chip({ active, children, onClick }: { active: boolean; children: React.ReactNode; onClick: () => void }) {
  return <button type="button" aria-pressed={active} onClick={onClick} className={`rounded-full px-3 py-1 text-sm ${active ? "bg-primary text-primary-foreground" : "bg-muted"}`}>{children}</button>;
}
