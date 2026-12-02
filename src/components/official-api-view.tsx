"use client";

import { AlertTriangleIcon, CalculatorIcon, CpuIcon, LayersIcon, ScaleIcon } from "lucide-react";
import Link from "next/link";

import { DataMark, FilterChip, FreshnessBadge, PriceLayerBadge, SectionNotice } from "@/components/marks";
import { PageBar } from "@/components/pager";
import { Money, useNow } from "@/components/money";
import { PageIntro, Shell } from "@/components/page-intro";
import { ErrorBlock, LoadingBlock } from "@/components/states";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useApi } from "@/components/use-api";
import { useQueryPatch } from "@/components/use-query";
import { MODEL_FAMILY_LABEL, formatWhen } from "@/lib/labels";
import type { CodingPlan, MetaPayload, ModelFamily, OfficialModel, Page } from "@/lib/types";
import { cn } from "@/lib/utils";

const FAMILIES: ModelFamily[] = ["claude", "gpt", "gemini", "grok", "domestic", "other"];

export function OfficialApiView({ initialModels, initialMeta }: { initialModels?: Page<OfficialModel> | null; initialMeta?: MetaPayload | null } = {}) {
  const { sp, set } = useQueryPatch();
  const now = useNow();
  const tab = sp.get("tab") === "plans" ? "plans" : "models";
  const family = sp.get("family") ?? "";
  const page = Math.max(1, Number(sp.get("page") ?? "1") || 1);
  const modelParams = new URLSearchParams({ pageSize: "50", page: String(page) });
  if (family) modelParams.set("family", family);
  const models = useApi<Page<OfficialModel>>(tab === "models" ? `/api/v1/official-api?${modelParams}` : null, initialModels ?? null);
  const plans = useApi<Page<CodingPlan>>(tab === "plans" ? "/api/v1/official-api?view=plans&pageSize=50" : null);
  const meta = useApi<MetaPayload>("/api/v1/meta", initialMeta ?? null);

  return (
    <Shell>
      <PageIntro
        eyebrow="官方 API"
        title="Token 按量单价与订阅额度是两套账"
        aside={
          <Link
            href="/calculator"
            className="inline-flex items-center gap-1.5 rounded-xl border border-primary/30 bg-primary/8 px-3.5 py-2 text-xs font-semibold text-primary transition-colors hover:bg-primary hover:text-primary-foreground"
          >
            <CalculatorIcon className="size-3.5" aria-hidden="true" />
            <span>打开月费计算器</span>
          </Link>
        }
      >
        标准模型按每百万 Token 核对输入、输出与缓存价；订阅 / Coding Plan 是月费加时间窗口额度。买了网页会员，不等于账户里有可调用的 API Token。
      </PageIntro>

      <Tabs value={tab} onValueChange={(value) => set({ tab: value === "models" ? null : "plans" })}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <TabsList className="h-10 rounded-xl p-1">
            <TabsTrigger value="models" className="gap-1.5 rounded-lg px-3.5 text-sm">
              <CpuIcon className="size-3.5" aria-hidden="true" />
              标准模型（按百万 Token）
            </TabsTrigger>
            <TabsTrigger value="plans" className="gap-1.5 rounded-lg px-3.5 text-sm">
              <LayersIcon className="size-3.5" aria-hidden="true" />
              订阅 / Coding Plan（非 Token）
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="models" className="mt-0 space-y-4">
          <div className="card-surface flex flex-wrap items-center gap-1.5 p-3">
            <FilterChip active={!family} onClick={() => set({ family: null }, true)}>全部模型族</FilterChip>
            {FAMILIES.map((item) => (
              <FilterChip
                key={item}
                active={family === item}
                onClick={() => set({ family: family === item ? null : item }, true)}
              >
                {MODEL_FAMILY_LABEL[item]}
              </FilterChip>
            ))}
          </div>

          {meta.data?.modules.officialApi.mode === "collected" ? (
            <SectionNotice tone="info" title="现金价按来源分行">
              厂商现金价、推理云现金价和 OpenRouter 同步价不会合并成一条官方价。最低渠道价在中转页。Coding Plan 没有公开 feed，这一页保持空白。
              {meta.data.attributions.length ? <span className="mt-1 block">{meta.data.attributions.filter((item) => item.includes("LLM Pricing") || item.includes("ZICQ") || item.includes("Grandet")).join(" ")}</span> : null}
            </SectionNotice>
          ) : null}

          {models.status === "loading" ? <LoadingBlock /> : null}
          {models.status === "error" ? <ErrorBlock message={models.error || "加载失败"} onRetry={models.reload} /> : null}

          <div className="grid gap-3.5">
            {models.data?.items.map((model) => (
              <article key={model.id} id={model.id} className="card-interactive p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-violet-500/12 px-2 py-0.5 text-xs font-semibold text-violet-700 dark:text-violet-300">
                        {MODEL_FAMILY_LABEL[model.family]}
                      </span>
                      <span className="text-xs text-muted-foreground">{model.vendor}</span>
                      <PriceLayerBadge layer={model.priceLayer} />
                      <DataMark sample={model.sample} provenance={model.provenance} />
                    </div>
                    <h2 className="mt-1.5 text-lg font-bold tracking-tight text-foreground">{model.model}</h2>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      className="inline-flex items-center gap-1 rounded-lg border border-primary/30 bg-primary/8 px-3 py-1.5 text-xs font-semibold text-primary transition-colors hover:bg-primary hover:text-primary-foreground"
                      href={`/calculator?model=${model.id}`}
                    >
                      <CalculatorIcon className="size-3.5" aria-hidden="true" />
                      <span>估算月费</span>
                    </Link>
                    <Link
                      className="inline-flex items-center gap-1 rounded-lg border border-border/80 bg-card px-2.5 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:text-primary"
                      href={`/pk?ids=official-model:${model.id}`}
                    >
                      <ScaleIcon className="size-3.5" aria-hidden="true" />
                      <span>PK</span>
                    </Link>
                  </div>
                </div>

                <dl className="mt-4 grid grid-cols-2 gap-2.5 md:grid-cols-4">
                  <RateTile label="输入 / 1M" rate={model.inputPerMTok} emphasize />
                  <RateTile label="输出 / 1M" rate={model.outputPerMTok} emphasize />
                  <RateTile label="缓存读取 / 1M" rate={model.cacheReadPerMTok} hidden={!model.cacheDisclosed} />
                  <RateTile label="缓存写入 / 1M" rate={model.cacheWritePerMTok} hidden={!model.cacheWritePerMTok} />
                </dl>

                {model.notes ? (
                  <p className="mt-3 text-xs leading-5 text-muted-foreground">{model.notes}</p>
                ) : null}

                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border/60 pt-3">
                  <FreshnessBadge freshness={model.freshness} compact />
                  <span className="text-xs text-muted-foreground">{now ? formatWhen(model.updatedAt, now) : ""}</span>
                  {!model.cacheDisclosed ? (
                    <span className="rounded bg-amber-500/12 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:text-amber-300">
                      缓存计费未披露
                    </span>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
          {models.data ? (
            <PageBar
              page={models.data.page}
              pageSize={models.data.pageSize}
              total={models.data.total}
              onPage={(next) => set({ page: next <= 1 ? null : String(next) }, true)}
            />
          ) : null}
        </TabsContent>

        <TabsContent value="plans" className="mt-0 space-y-4">
          {meta.data?.modules.codingPlans.mode === "empty" ? (
            <SectionNotice tone="warn" title="订阅额度还是空的">
              {meta.data.modules.codingPlans.note}
            </SectionNotice>
          ) : null}
          {plans.status === "loading" ? <LoadingBlock /> : null}
          {plans.status === "error" ? <ErrorBlock message={plans.error || "加载失败"} onRetry={plans.reload} /> : null}

          <div className="grid gap-4 md:grid-cols-2">
            {plans.data?.items.map((plan) => (
              <article key={plan.id} id={plan.id} className="card-interactive flex flex-col p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-md bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                        {plan.kind === "web_subscription" ? "网页订阅" : "Coding Plan"}
                      </span>
                      <span className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:text-amber-200">
                        非 API Token
                      </span>
                      <span className="text-xs text-muted-foreground">{plan.vendor}</span>
                    </div>
                    <h2 className="mt-2 text-lg font-bold tracking-tight text-foreground">{plan.name}</h2>
                  </div>
                  <DataMark sample={plan.sample} provenance={plan.provenance} />
                </div>

                <div className="mt-3 flex items-baseline gap-1.5">
                  <p className="num text-3xl font-bold tracking-tight text-foreground">
                    {plan.monthlyFee ? (
                      <Money
                        cny={plan.monthlyFee.currency === "CNY" ? plan.monthlyFee.amount : null}
                        usd={plan.monthlyFee.currency === "USD" ? plan.monthlyFee.amount : null}
                      />
                    ) : (
                      <span className="text-lg text-muted-foreground">月费未披露</span>
                    )}
                  </p>
                  <span className="text-xs font-medium text-muted-foreground">/ 月</span>
                </div>

                <dl className="mt-4 grid grid-cols-3 gap-2">
                  <div className="kpi-tile">
                    <dt className="text-[11px] text-muted-foreground">5 小时窗口</dt>
                    <dd className="mt-1 text-xs font-semibold text-foreground">{plan.quotas.window5h ?? "未披露"}</dd>
                  </div>
                  <div className="kpi-tile">
                    <dt className="text-[11px] text-muted-foreground">每周额度</dt>
                    <dd className="mt-1 text-xs font-semibold text-foreground">{plan.quotas.week ?? "未披露"}</dd>
                  </div>
                  <div className="kpi-tile">
                    <dt className="text-[11px] text-muted-foreground">每月额度</dt>
                    <dd className="mt-1 text-xs font-semibold text-foreground">{plan.quotas.month ?? "未披露"}</dd>
                  </div>
                </dl>

                <div className="mt-3.5 flex flex-wrap gap-1.5">
                  {plan.models.map((m) => (
                    <span key={m} className="rounded-md border border-border/80 bg-muted/50 px-2 py-0.5 text-xs font-medium text-foreground">
                      {m}
                    </span>
                  ))}
                </div>

                <div className="mt-3.5 flex flex-1 items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/8 px-3 py-2 text-xs leading-5 text-amber-900 dark:text-amber-200">
                  <AlertTriangleIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                  <span>{plan.limits}</span>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-border/70 pt-3">
                  <FreshnessBadge freshness={plan.freshness} compact />
                  <Link
                    className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                    href={`/pk?ids=coding-plan:${plan.id}`}
                  >
                    <ScaleIcon className="size-3.5" aria-hidden="true" />
                    <span>加入 PK 对比</span>
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </Shell>
  );
}

function RateTile({
  label,
  rate,
  hidden,
  emphasize = false,
}: {
  label: string;
  rate: { amount: number; currency: "CNY" | "USD" } | null;
  hidden?: boolean;
  emphasize?: boolean;
}) {
  const empty = hidden || !rate;
  return (
    <div className={cn("kpi-tile", emphasize && !empty && "border-primary/20 bg-primary/[0.035]")}>
      <dt className="text-[11px] font-medium text-muted-foreground">{label}</dt>
      <dd className={cn("num mt-1", empty ? "text-sm font-medium text-muted-foreground" : emphasize ? "text-lg font-bold text-foreground" : "text-base font-semibold text-foreground")}>
        {empty ? (
          "未披露"
        ) : (
          <Money cny={rate.currency === "CNY" ? rate.amount : null} usd={rate.currency === "USD" ? rate.amount : null} />
        )}
      </dd>
    </div>
  );
}
