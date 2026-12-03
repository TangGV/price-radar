"use client";

import { AlertTriangleIcon, ChevronDownIcon, CpuIcon, LayersIcon, TrendingDownIcon } from "lucide-react";
import { useEffect, useState } from "react";

import { DataMark, FilterChip, SectionNotice } from "@/components/marks";
import { Money } from "@/components/money";
import { PageIntro, Shell } from "@/components/page-intro";
import { useCurrency } from "@/components/providers";
import { EmptyBlock, ErrorBlock, LoadingBlock } from "@/components/states";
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
  { label: "日常编码", inTok: "1000000", outTok: "200000", hit: "0.7", calls: "20" },
  { label: "重度 Agent", inTok: "2500000", outTok: "400000", hit: "0.85", calls: "30" },
];

export function CalculatorView() {
  const { sp, set } = useQueryPatch();
  const { currency, fx } = useCurrency();
  const models = useApi<Page<OfficialModel>>("/api/v1/official-api?pageSize=50");
  const plans = useApi<Page<CodingPlan>>("/api/v1/official-api?view=plans&pageSize=50");
  const relays = useApi<Page<RelayQuote>>("/api/v1/relays?includeStale=1&pageSize=100&kind=blended_ratio");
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
        title="成本计算"
        aside={
          <span className="num font-mono text-xs text-muted-foreground">
            $1 = ¥{rate}
          </span>
        }
      >
        按 Token 用量估算官方与中转月费。
      </PageIntro>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex gap-1.5" role="group" aria-label="计算模式">
          <FilterChip active={mode === "token"} onClick={() => set({ mode: null })}>
            <CpuIcon className="size-3.5" aria-hidden="true" />
            按 Token
          </FilterChip>
          <FilterChip active={mode === "plan"} onClick={() => set({ mode: "plan" })}>
            <LayersIcon className="size-3.5" aria-hidden="true" />
            按订阅包
          </FilterChip>
        </div>

        {mode === "token" ? (
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-muted-foreground">场景：</span>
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
        <div className="grid gap-4 lg:grid-cols-[1fr_1.15fr] lg:items-start">
          {/* Inputs Panel */}
          <form className="card-surface space-y-3.5 p-4 sm:p-5" onSubmit={(event) => event.preventDefault()}>
            <Field label="官方模型">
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

            <Field label="对比中转（可选）" hint={related.length ? `${related.length} 个可选` : "暂无匹配"}>
              <select
                className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={relay?.id ?? ""}
                onChange={(event) => set({ relay: event.target.value || null })}
              >
                <option value="">仅算官方直连</option>
                {related.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.stationName} · {item.groupName} · {item.blendedRatio == null ? "无法计算" : `${item.blendedRatio}x`}
                  </option>
                ))}
              </select>
            </Field>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="单次输入 Token">
                <Input className="num font-mono" inputMode="numeric" value={inputTokens} onChange={(event) => setInputTokens(event.target.value)} />
              </Field>
              <Field label="单次输出 Token">
                <Input className="num font-mono" inputMode="numeric" value={outputTokens} onChange={(event) => setOutputTokens(event.target.value)} />
              </Field>
              <Field label="缓存命中率 (0–1)">
                <Input className="num font-mono" inputMode="decimal" value={hit} onChange={(event) => setHit(event.target.value)} />
              </Field>
              <Field label="月调用次数">
                <Input className="num font-mono" inputMode="numeric" value={calls} onChange={(event) => setCalls(event.target.value)} />
              </Field>
            </div>
          </form>

          {/* Sticky Result Card */}
          <aside className="card-surface space-y-4 border-primary/30 p-4 sm:p-5 lg:sticky lg:top-20">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-bold text-foreground">{model.model}</p>
              <DataMark sample={model.sample} provenance={model.provenance} />
            </div>

            <div className={cn("grid gap-3", relay ? "sm:grid-cols-2" : "grid-cols-1")}>
              <div className="kpi-tile">
                <p className="text-xs text-muted-foreground">官方月费</p>
                <p className="num mt-1 text-3xl font-bold tracking-tight text-foreground">
                  {estimate.officialCny == null ? "无法估算" : <Money cny={estimate.officialCny} />}
                </p>
                {estimate.officialUsd != null && estimate.officialCny != null ? (
                  <p className="num mt-0.5 font-mono text-xs text-muted-foreground">
                    ≈ {currency === "CNY" ? formatMoney(estimate.officialUsd, "USD") : formatMoney(estimate.officialCny, "CNY")}
                  </p>
                ) : null}
              </div>

              {relay ? (
                <div className="kpi-tile border-primary/35 bg-primary/[0.05]">
                  <div className="flex items-center justify-between gap-1">
                    <p className="text-xs font-semibold text-primary">中转月费</p>
                    {relaySavingsPct != null ? (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                        <TrendingDownIcon className="size-2.5" aria-hidden="true" />
                        省 {relaySavingsPct}%
                      </span>
                    ) : null}
                  </div>
                  <p className="num mt-1 text-3xl font-bold tracking-tight text-primary">
                    {estimate.relayCny == null ? (
                      <span className="text-base text-destructive">无法计算</span>
                    ) : (
                      <Money cny={estimate.relayCny} />
                    )}
                  </p>
                  {estimate.adjustedRelayCny != null ? (
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      含缓存 <strong className="num text-foreground"><Money cny={estimate.adjustedRelayCny} /></strong>
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>

            {relay && estimate.officialCny != null ? (
              <div className="space-y-2 rounded-xl bg-muted/35 p-3">
                <CostBar label="官方直连" cny={estimate.officialCny} max={maxCost} barClass="bg-muted-foreground/55" />
                {estimate.relayCny != null ? (
                  <CostBar label={relay.stationName} cny={estimate.relayCny} max={maxCost} barClass="bg-primary" />
                ) : null}
                {estimate.adjustedRelayCny != null ? (
                  <CostBar label="中转（含缓存）" cny={estimate.adjustedRelayCny} max={maxCost} barClass="bg-sky-500" />
                ) : null}
              </div>
            ) : null}

            {model.freshness === "stale" ? (
              <SectionNotice tone="danger">该单价已过期，仅供参考。</SectionNotice>
            ) : null}

            {estimate.warnings.map((item) => (
              <SectionNotice key={item} tone="warn">{item}</SectionNotice>
            ))}

            <details className="rounded-lg border border-border/60 bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
              <summary className="flex list-none items-center justify-between font-medium text-foreground/80">
                <span>计算口径</span>
                <ChevronDownIcon className="size-3.5" aria-hidden="true" />
              </summary>
              <p className="mt-1.5 font-mono leading-5">{estimate.formula}</p>
            </details>
          </aside>
        </div>
      ) : null}

      {mode === "plan" ? (
        plans.status === "loading" ? (
          <LoadingBlock />
        ) : plan ? (
          <article className="card-surface max-w-2xl p-5">
            <Label htmlFor="plan" className="text-xs font-semibold text-muted-foreground">订阅 / Coding Plan</Label>
            <select
              id="plan"
              className="mt-1.5 h-9 w-full rounded-lg border border-input bg-background px-3 text-sm font-medium text-foreground"
              value={plan.id}
              onChange={(event) => set({ plan: event.target.value })}
            >
              {plans.data?.items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.vendor} · {item.name}
                </option>
              ))}
            </select>

            <div className="mt-4 flex items-baseline gap-1.5">
              <p className="num text-3xl font-bold text-primary">
                {plan.monthlyFee ? (
                  <Money
                    cny={plan.monthlyFee.currency === "CNY" ? plan.monthlyFee.amount : null}
                    usd={plan.monthlyFee.currency === "USD" ? plan.monthlyFee.amount : null}
                  />
                ) : (
                  <span className="text-lg text-muted-foreground">未披露</span>
                )}
              </p>
              <span className="text-xs text-muted-foreground">/ 月</span>
            </div>

            <dl className="mt-3.5 grid gap-2.5 sm:grid-cols-3">
              <div className="kpi-tile">
                <dt className="text-[11px] text-muted-foreground">5h 窗口</dt>
                <dd className="mt-0.5 text-sm font-bold text-foreground">{plan.quotas.window5h ?? "—"}</dd>
              </div>
              <div className="kpi-tile">
                <dt className="text-[11px] text-muted-foreground">每周</dt>
                <dd className="mt-0.5 text-sm font-bold text-foreground">{plan.quotas.week ?? "—"}</dd>
              </div>
              <div className="kpi-tile">
                <dt className="text-[11px] text-muted-foreground">每月</dt>
                <dd className="mt-0.5 text-sm font-bold text-foreground">{plan.quotas.month ?? "—"}</dd>
              </div>
            </dl>

            {plan.limits ? (
              <p className="mt-3.5 flex items-start gap-1.5 text-xs text-amber-800 dark:text-amber-300">
                <AlertTriangleIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                <span>{plan.limits}</span>
              </p>
            ) : null}
          </article>
        ) : (
          <EmptyBlock title="暂无订阅包数据" body="当前数据源暂未收录 Coding Plan。" />
        )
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
      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
        <div className={cn("h-full rounded-full transition-all duration-300", barClass)} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between gap-2">
        <Label className="text-xs font-semibold text-foreground">{label}</Label>
        {hint ? <span className="text-[11px] text-muted-foreground">{hint}</span> : null}
      </div>
      {children}
    </div>
  );
}
