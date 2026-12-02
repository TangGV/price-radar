"use client";

import { AlertTriangleIcon, CalculatorIcon, CpuIcon, LayersIcon, SparklesIcon, TrendingDownIcon } from "lucide-react";
import { useEffect, useState } from "react";

import { DataMark, FilterChip, SectionNotice } from "@/components/marks";
import { Money } from "@/components/money";
import { PageIntro, Shell } from "@/components/page-intro";
import { useCurrency } from "@/components/providers";
import { ErrorBlock, LoadingBlock } from "@/components/states";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useApi } from "@/components/use-api";
import { useQueryPatch } from "@/components/use-query";
import { formatMoney } from "@/lib/labels";
import { estimateMonthlyCost } from "@/lib/pricing";
import type { CodingPlan, OfficialModel, Page, RelayQuote } from "@/lib/types";
import { cn } from "@/lib/utils";

const PRESETS = [
  { label: "轻度问答", inTok: "200000", outTok: "80000", hit: "0.2", calls: "15" },
  { label: "日常编码 Agent", inTok: "1000000", outTok: "200000", hit: "0.7", calls: "20" },
  { label: "高频长上下文", inTok: "2500000", outTok: "400000", hit: "0.85", calls: "30" },
];

export function CalculatorView({ initialModels, initialPlans, initialRelays }: { initialModels?: Page<OfficialModel> | null; initialPlans?: Page<CodingPlan> | null; initialRelays?: Page<RelayQuote> | null } = {}) {
  const { sp, set } = useQueryPatch();
  const { currency, fx } = useCurrency();
  const models = useApi<Page<OfficialModel>>("/api/v1/official-api?pageSize=50", initialModels ?? null);
  const plans = useApi<Page<CodingPlan>>("/api/v1/official-api?view=plans&pageSize=50", initialPlans ?? null);
  const relays = useApi<Page<RelayQuote>>("/api/v1/relays?includeStale=1&pageSize=100&kind=blended_ratio", initialRelays ?? null);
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
  const related = relays.data?.items.filter((item) => model && item.modelName === model.model && (item.quoteKind ?? "blended_ratio") === "blended_ratio") ?? [];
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

  const relaySavingsPct =
    estimate && estimate.officialCny != null && estimate.officialCny > 0 && estimate.relayCny != null && estimate.relayCny < estimate.officialCny
      ? Math.round(((estimate.officialCny - estimate.relayCny) / estimate.officialCny) * 100)
      : null;

  const maxCost =
    estimate && estimate.officialCny != null
      ? Math.max(estimate.officialCny, estimate.relayCny ?? 0, estimate.adjustedRelayCny ?? 0, 1)
      : 1;

  return (
    <Shell>
      <PageIntro
        eyebrow="成本计算"
        title="先选计费口径，再算一个月大概花多少钱"
        aside={
          <div className="kpi-tile text-right">
            <p className="text-[11px] text-muted-foreground">计算汇率</p>
            <p className="num font-mono text-sm font-bold text-foreground">1 USD = ¥{rate}</p>
            <p className="text-[11px] text-muted-foreground">{fx?.asOf ?? "示例"}</p>
          </div>
        }
      >
        Token 模式按官方每百万 Token 单价核算；叠加中转分组时按综合倍率折算，缓存未披露不假装有折扣。订阅模式单独展示月费与时间窗口，避免与 API Token 混算。
      </PageIntro>

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2" role="group" aria-label="计算模式">
          <FilterChip active={mode === "token"} onClick={() => set({ mode: null })}>
            <CpuIcon className="size-3.5" aria-hidden="true" />
            按 Token 用量估算
          </FilterChip>
          <FilterChip active={mode === "plan"} onClick={() => set({ mode: "plan" })}>
            <LayersIcon className="size-3.5" aria-hidden="true" />
            按订阅额度查看
          </FilterChip>
        </div>

        {mode === "token" ? (
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="inline-flex items-center gap-1 font-medium text-muted-foreground">
              <SparklesIcon className="size-3 text-primary" aria-hidden="true" />
              快捷场景：
            </span>
            {PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setInputTokens(preset.inTok);
                  setOutputTokens(preset.outTok);
                  setHit(preset.hit);
                  setCalls(preset.calls);
                }}
                className="rounded-lg border border-border/80 bg-card px-2.5 py-1 font-medium text-foreground transition-colors hover:border-primary/45 hover:text-primary"
              >
                {preset.label}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {models.status === "error" ? <ErrorBlock message={models.error || "加载失败"} onRetry={models.reload} /> : null}
      {mode === "token" && models.status === "loading" ? <LoadingBlock /> : null}

      {mode === "token" && model && estimate ? (
        <div className="grid gap-5 lg:grid-cols-[1fr_1.15fr] lg:items-start">
          {/* Inputs Panel */}
          <form className="card-surface space-y-4 p-5" onSubmit={(event) => event.preventDefault()}>
            <div className="flex items-center justify-between border-b border-border/70 pb-3">
              <p className="flex items-center gap-2 text-sm font-bold text-foreground">
                <CalculatorIcon className="size-4 text-primary" aria-hidden="true" />
                用量参数设置
              </p>
              <DataMark sample={model?.sample ?? true} provenance={model?.provenance} />
            </div>

            <Field label="1. 选择官方模型">
              <select
                className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={model.id}
                onChange={(event) => set({ model: event.target.value, relay: null })}
              >
                {models.data?.items.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.vendor} · {item.model}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="2. 对比中转分组（可选）" hint={related.length ? `匹配到 ${related.length} 个示例分组` : "当前模型暂无匹配示例分组"}>
              <select
                className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={relay?.id ?? ""}
                onChange={(event) => set({ relay: event.target.value || null })}
              >
                <option value="">只算官方直连价</option>
                {related.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.stationName} · {item.groupName} · {item.blendedRatio == null ? "无法计算" : `${item.blendedRatio}x`}
                  </option>
                ))}
              </select>
            </Field>

            <div className="grid gap-3.5 sm:grid-cols-2">
              <Field label="单次输入 Token">
                <Input className="num font-mono" inputMode="numeric" value={inputTokens} onChange={(event) => setInputTokens(event.target.value)} />
              </Field>
              <Field label="单次输出 Token">
                <Input className="num font-mono" inputMode="numeric" value={outputTokens} onChange={(event) => setOutputTokens(event.target.value)} />
              </Field>
              <Field label="缓存命中率（0 ~ 1）">
                <Input className="num font-mono" inputMode="decimal" value={hit} onChange={(event) => setHit(event.target.value)} />
              </Field>
              <Field label="每月调用次数">
                <Input className="num font-mono" inputMode="numeric" value={calls} onChange={(event) => setCalls(event.target.value)} />
              </Field>
            </div>
          </form>

          {/* Sticky Result Dashboard */}
          <aside className="card-surface space-y-5 border-primary/30 p-5 lg:sticky lg:top-28">
            <div className="flex items-center justify-between border-b border-border/70 pb-3">
              <div>
                <p className="text-xs font-semibold text-primary">月度成本估算结果</p>
                <p className="mt-0.5 text-sm font-bold text-foreground">{model.model}</p>
              </div>
              <DataMark sample={model?.sample ?? true} provenance={model?.provenance} />
            </div>

            <div className={cn("grid gap-3", relay ? "sm:grid-cols-2" : "grid-cols-1")}>
              <div className="kpi-tile">
                <p className="text-xs font-medium text-muted-foreground">官方 API 预估月费</p>
                <p className="num mt-1.5 text-3xl font-bold tracking-tight text-foreground">
                  {estimate.officialCny == null ? "无法估算" : <Money cny={estimate.officialCny} />}
                </p>
                {estimate.officialUsd != null && estimate.officialCny != null ? (
                  <p className="num mt-1 font-mono text-xs text-muted-foreground">
                    约合 {currency === "CNY" ? formatMoney(estimate.officialUsd, "USD") : formatMoney(estimate.officialCny, "CNY")}
                  </p>
                ) : null}
              </div>

              {relay ? (
                <div className="kpi-tile border-primary/35 bg-primary/[0.05]">
                  <div className="flex items-center justify-between gap-1">
                    <p className="text-xs font-semibold text-primary">中转预估月费</p>
                    {relaySavingsPct != null ? (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                        <TrendingDownIcon className="size-3" aria-hidden="true" />
                        省 {relaySavingsPct}%
                      </span>
                    ) : null}
                  </div>
                  <p className="num mt-1.5 text-3xl font-bold tracking-tight text-primary">
                    {estimate.relayCny == null ? (
                      <span className="text-lg text-destructive">无法计算</span>
                    ) : (
                      <Money cny={estimate.relayCny} />
                    )}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    含缓存修正：
                    <strong className="num text-foreground">
                      {estimate.adjustedRelayCny == null ? "未披露" : <Money cny={estimate.adjustedRelayCny} />}
                    </strong>
                  </p>
                </div>
              ) : null}
            </div>

            {/* Visual Cost Comparison Bars */}
            {relay && estimate.officialCny != null ? (
              <div className="space-y-2.5 rounded-xl border border-border/70 bg-muted/30 p-3.5">
                <p className="text-xs font-semibold text-foreground">官方 vs 中转费用对比</p>
                <CostBar label="官方直连" cny={estimate.officialCny} max={maxCost} barClass="bg-muted-foreground/55" />
                {estimate.relayCny != null ? (
                  <CostBar label={`${relay.stationName} · 按综合倍率`} cny={estimate.relayCny} max={maxCost} barClass="bg-primary" />
                ) : null}
                {estimate.adjustedRelayCny != null ? (
                  <CostBar label="中转 · 含缓存倍率修正" cny={estimate.adjustedRelayCny} max={maxCost} barClass="bg-sky-500" />
                ) : null}
              </div>
            ) : null}

            <div className="rounded-xl border border-border/70 bg-muted/40 p-3.5">
              <p className="text-[11px] font-semibold text-muted-foreground">计算明细</p>
              <p className="mt-1 font-mono text-xs leading-6 text-foreground">{estimate.formula}</p>
            </div>

            {model.freshness === "stale" ? (
              <SectionNotice tone="danger">
                该官方单价已过期，估算结果仅作演示，不能当成可买价格。
              </SectionNotice>
            ) : null}

            {estimate.warnings.map((item) => (
              <SectionNotice key={item} tone="warn">
                {item}
              </SectionNotice>
            ))}

            <p className="text-xs text-muted-foreground">
              汇率 {rate} · 日期 {fx?.asOf ?? "示例"}{fx?.sample ? " · 汇率是示例" : ""}。综合倍率只比较充值倍率，不含额度价。
            </p>
          </aside>
        </div>
      ) : null}

      {mode === "plan" ? (
        plans.status === "loading" ? (
          <LoadingBlock />
        ) : plan ? (
          <article className="card-surface max-w-2xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label htmlFor="plan" className="text-sm font-bold">选择订阅 / Coding Plan 套餐</Label>
              <span className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:text-amber-200">
                非 API Token 包
              </span>
            </div>
            <select
              id="plan"
              className="mt-2 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-medium text-foreground"
              value={plan.id}
              onChange={(event) => set({ plan: event.target.value })}
            >
              {plans.data?.items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.vendor} · {item.name}
                </option>
              ))}
            </select>

            <div className="mt-5 flex items-baseline gap-2">
              <p className="num text-4xl font-bold tracking-tight text-primary">
                {plan.monthlyFee ? (
                  <Money
                    cny={plan.monthlyFee.currency === "CNY" ? plan.monthlyFee.amount : null}
                    usd={plan.monthlyFee.currency === "USD" ? plan.monthlyFee.amount : null}
                  />
                ) : (
                  <span className="text-xl text-muted-foreground">未披露</span>
                )}
              </p>
              <span className="text-sm font-medium text-muted-foreground">/ 月</span>
            </div>

            <dl className="mt-4 grid gap-3 sm:grid-cols-3">
              <div className="kpi-tile">
                <dt className="text-xs text-muted-foreground">5 小时窗口</dt>
                <dd className="mt-1 text-sm font-bold text-foreground">{plan.quotas.window5h ?? "未披露"}</dd>
              </div>
              <div className="kpi-tile">
                <dt className="text-xs text-muted-foreground">每周额度</dt>
                <dd className="mt-1 text-sm font-bold text-foreground">{plan.quotas.week ?? "未披露"}</dd>
              </div>
              <div className="kpi-tile">
                <dt className="text-xs text-muted-foreground">每月额度</dt>
                <dd className="mt-1 text-sm font-bold text-foreground">{plan.quotas.month ?? "未披露"}</dd>
              </div>
            </dl>

            <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/8 p-3.5 text-xs leading-5 text-amber-900 dark:text-amber-200">
              <AlertTriangleIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <p>{plan.limits}</p>
            </div>
          </article>
        ) : null
      ) : null}
    </Shell>
  );
}

function CostBar({ label, cny, max, barClass }: { label: string; cny: number; max: number; barClass: string }) {
  const pct = Math.max(8, Math.min(100, Math.round((cny / max) * 100)));
  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="num font-semibold text-foreground">
          <Money cny={cny} />
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-muted">
        <div className={cn("h-full rounded-full transition-all duration-300", barClass)} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <Label className="text-xs font-semibold text-foreground">{label}</Label>
        {hint ? <span className="text-[11px] text-muted-foreground">{hint}</span> : null}
      </div>
      {children}
    </div>
  );
}
