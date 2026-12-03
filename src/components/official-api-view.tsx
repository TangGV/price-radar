"use client";

import { AlertTriangleIcon, CheckIcon, ChevronDownIcon, CopyIcon, CpuIcon, LayersIcon, SearchIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { BrandBadge, BrandIcon, resolveBrandKey } from "@/components/brand-icons";
import { DataMark, FilterChip, FreshnessBadge, InfoTip, PriceLayerBadge } from "@/components/marks";
import { Money, useNow } from "@/components/money";
import { PageIntro, Shell } from "@/components/page-intro";
import { PageBar } from "@/components/pager";
import { EmptyBlock, ErrorBlock, LoadingBlock } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useApi } from "@/components/use-api";
import { useQueryPatch } from "@/components/use-query";
import { MODEL_FAMILY_LABEL, formatWhen } from "@/lib/labels";
import type { CodingPlan, MetaPayload, ModelFamily, OfficialModel, Page, TokenRate } from "@/lib/types";
import { cn } from "@/lib/utils";

const FAMILIES: ModelFamily[] = ["claude", "gpt", "gemini", "grok", "domestic", "other"];

export function OfficialApiView() {
  const { sp, set } = useQueryPatch();
  const now = useNow();
  const meta = useApi<MetaPayload>("/api/v1/meta");
  const showPlansTab = Boolean(meta.data && meta.data.modules.codingPlans.mode !== "empty");
  const tab = showPlansTab && sp.get("tab") === "plans" ? "plans" : "models";
  const family = sp.get("family") ?? "";
  const queryQ = sp.get("q") ?? "";
  const [prevQuery, setPrevQuery] = useState(queryQ);
  const [draft, setDraft] = useState(queryQ);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  if (prevQuery !== queryQ) {
    setPrevQuery(queryQ);
    setDraft(queryQ);
  }

  async function copyModel(id: string, name: string) {
    try {
      await navigator.clipboard.writeText(name);
      setCopiedId(id);
      toast.success(`已复制 ${name}`);
      window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1500);
    } catch {
      toast.error("复制失败");
    }
  }

  const page = Math.max(1, Number(sp.get("page") ?? "1") || 1);
  const modelParams = new URLSearchParams({ pageSize: "50", page: String(page) });
  if (family) modelParams.set("family", family);
  if (queryQ) modelParams.set("q", queryQ);

  const models = useApi<Page<OfficialModel>>(tab === "models" ? `/api/v1/official-api?${modelParams}` : null);
  const plans = useApi<Page<CodingPlan>>(tab === "plans" ? "/api/v1/official-api?view=plans&pageSize=50" : null);
  const apiAttributions = (meta.data?.attributions ?? []).filter(
    (item) => item.includes("LLM Pricing") || item.includes("ZICQ") || item.includes("Grandet"),
  );

  return (
    <Shell>
      <PageIntro
        title="官方 API"
        aside={
          tab === "models" && models.data ? (
            <span className="num text-xs text-muted-foreground">
              共 <strong className="text-foreground">{models.data.total}</strong> 条
            </span>
          ) : null
        }
      >
        每百万 Token 现金单价，按来源分行展示。
      </PageIntro>

      <Tabs value={tab} onValueChange={(value) => set({ tab: value === "models" ? null : "plans" })}>
        {showPlansTab ? (
          <div className="mb-4 flex items-center justify-between gap-2">
            <TabsList className="h-9 rounded-xl p-1">
              <TabsTrigger value="models" className="gap-1.5 rounded-lg px-3 text-xs sm:text-sm">
                <CpuIcon className="size-3.5" aria-hidden="true" />
                按量 Token
              </TabsTrigger>
              <TabsTrigger value="plans" className="gap-1.5 rounded-lg px-3 text-xs sm:text-sm">
                <LayersIcon className="size-3.5" aria-hidden="true" />
                订阅额度包
              </TabsTrigger>
            </TabsList>
          </div>
        ) : null}

        <TabsContent value="models" className="mt-0 space-y-3.5">
          {/* Compact Search & Family Filter */}
          <form
            className="card-surface space-y-2.5 p-3.5"
            onSubmit={(event) => {
              event.preventDefault();
              set({ q: draft.trim() || null }, true);
            }}
          >
            <div className="flex gap-2">
              <div className="relative flex-1">
                <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <Input
                  className="h-9 pl-9"
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder="搜模型或厂商，例如 Claude、GPT-5、Gemini、DeepSeek…"
                  aria-label="搜索 API 模型"
                />
              </div>
              <Button type="submit" size="sm" className="h-9 px-4">搜索</Button>
            </div>
            <div className="flex flex-wrap gap-1.5 border-t border-border/60 pt-2.5">
              <FilterChip active={!family} onClick={() => set({ family: null }, true)}>全部</FilterChip>
              {FAMILIES.map((item) => (
                <FilterChip
                  key={item}
                  active={family === item}
                  onClick={() => set({ family: family === item ? null : item }, true)}
                >
                  {item !== "other" && item !== "domestic" ? (
                    <BrandIcon brand={resolveBrandKey({ family: item })} className="size-3" />
                  ) : null}
                  {MODEL_FAMILY_LABEL[item]}
                </FilterChip>
              ))}
            </div>
          </form>

          {models.status === "loading" && !models.data ? <LoadingBlock /> : null}
          {models.status === "error" && !models.data ? <ErrorBlock message={models.error || "加载失败"} onRetry={models.reload} /> : null}
          {models.status === "ready" && models.data?.items.length === 0 ? (
            <EmptyBlock title="无匹配模型" body="尝试清空搜索词或切换模型族筛选。" />
          ) : null}

          {models.data && models.data.items.length > 0 ? (
            <div className={cn("card-surface overflow-x-auto transition-opacity duration-150", models.isFetching && "opacity-70")}>
              <table className="w-full min-w-[640px] text-left text-sm">
                <caption className="sr-only">官方 API 模型单价（每百万 Token）</caption>
                <thead className="border-b border-border/80 bg-muted/45 text-xs font-semibold text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5">模型 / 来源</th>
                    <th className="px-4 py-2.5 text-right">输入 / 1M</th>
                    <th className="px-4 py-2.5 text-right">输出 / 1M</th>
                    <th className="px-4 py-2.5 text-right">缓存读 / 写</th>
                    <th className="px-4 py-2.5 text-right">更新</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/65">
                  {models.data.items.map((model) => (
                    <tr key={model.id} id={model.id} className="ue-row group">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <BrandBadge brand={resolveBrandKey({ family: model.family, name: model.model, vendor: model.vendor })} size="sm" />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold text-foreground">{model.model}</span>
                              <button
                                type="button"
                                onClick={() => copyModel(model.id, model.model)}
                                aria-label={`复制 ${model.model}`}
                                title="复制模型名"
                                className="inline-flex size-5 items-center justify-center rounded text-muted-foreground/60 opacity-0 transition-opacity duration-150 hover:bg-muted hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100"
                              >
                                {copiedId === model.id ? (
                                  <CheckIcon className="size-3 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                                ) : (
                                  <CopyIcon className="size-3" aria-hidden="true" />
                                )}
                              </button>
                              {model.notes ? <InfoTip text={model.notes} label="备注" /> : null}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                              <span>{model.vendor}</span>
                              <PriceLayerBadge layer={model.priceLayer} />
                              <DataMark sample={model.sample} provenance={model.provenance} />
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <span className="num text-base font-bold text-foreground">
                          <RateValue rate={model.inputPerMTok} />
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <span className="num text-base font-bold text-foreground">
                          <RateValue rate={model.outputPerMTok} />
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap text-xs">
                        {model.cacheDisclosed && (model.cacheReadPerMTok || model.cacheWritePerMTok) ? (
                          <span className="num text-muted-foreground">
                            <span className="font-medium text-foreground"><RateValue rate={model.cacheReadPerMTok} /></span>
                            <span className="mx-1 text-border">/</span>
                            <RateValue rate={model.cacheWritePerMTok} />
                          </span>
                        ) : (
                          <span className="text-muted-foreground/70">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <FreshnessBadge freshness={model.freshness} compact />
                          {now ? <span className="text-[11px] text-muted-foreground">{formatWhen(model.updatedAt, now)}</span> : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          {models.data ? (
            <PageBar
              page={models.data.page}
              pageSize={models.data.pageSize}
              total={models.data.total}
              onPage={(next) => set({ page: next <= 1 ? null : String(next) }, true)}
            />
          ) : null}

          {apiAttributions.length > 0 ? (
            <details className="rounded-xl border border-border/60 bg-card/60 px-3.5 py-2.5 text-xs text-muted-foreground">
              <summary className="flex list-none items-center justify-between font-medium text-foreground/80">
                <span>数据来源与署名</span>
                <ChevronDownIcon className="size-3.5" aria-hidden="true" />
              </summary>
              <ul className="mt-2 space-y-1 leading-5">
                {apiAttributions.map((item) => <li key={item}>{item}</li>)}
              </ul>
            </details>
          ) : null}
        </TabsContent>

        {showPlansTab ? (
          <TabsContent value="plans" className="mt-0 space-y-3.5">
            {plans.status === "loading" ? <LoadingBlock /> : null}
            {plans.status === "error" ? <ErrorBlock message={plans.error || "加载失败"} onRetry={plans.reload} /> : null}
            {plans.status === "ready" && plans.data?.items.length === 0 ? (
              <EmptyBlock title="暂无订阅额度包" body="当前数据源暂未收录。" />
            ) : null}

            <div className="grid gap-3.5 md:grid-cols-2">
              {plans.data?.items.map((plan) => (
                <article key={plan.id} id={plan.id} className="card-interactive flex flex-col p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[11px] font-semibold text-primary">
                          {plan.kind === "web_subscription" ? "网页订阅" : "Coding Plan"}
                        </span>
                        <span className="text-xs text-muted-foreground">{plan.vendor}</span>
                      </div>
                      <h2 className="mt-1.5 text-base font-bold text-foreground">{plan.name}</h2>
                    </div>
                    <DataMark sample={plan.sample} provenance={plan.provenance} />
                  </div>

                  <div className="mt-2.5 flex items-baseline gap-1">
                    <p className="num text-2xl font-bold text-foreground">
                      {plan.monthlyFee ? (
                        <Money
                          cny={plan.monthlyFee.currency === "CNY" ? plan.monthlyFee.amount : null}
                          usd={plan.monthlyFee.currency === "USD" ? plan.monthlyFee.amount : null}
                        />
                      ) : (
                        <span className="text-base text-muted-foreground">未披露</span>
                      )}
                    </p>
                    <span className="text-xs text-muted-foreground">/ 月</span>
                  </div>

                  <dl className="mt-3 grid grid-cols-3 gap-2">
                    <div className="kpi-tile">
                      <dt className="text-[11px] text-muted-foreground">5h 窗口</dt>
                      <dd className="mt-0.5 text-xs font-semibold text-foreground">{plan.quotas.window5h ?? "—"}</dd>
                    </div>
                    <div className="kpi-tile">
                      <dt className="text-[11px] text-muted-foreground">每周</dt>
                      <dd className="mt-0.5 text-xs font-semibold text-foreground">{plan.quotas.week ?? "—"}</dd>
                    </div>
                    <div className="kpi-tile">
                      <dt className="text-[11px] text-muted-foreground">每月</dt>
                      <dd className="mt-0.5 text-xs font-semibold text-foreground">{plan.quotas.month ?? "—"}</dd>
                    </div>
                  </dl>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {plan.models.map((m) => (
                      <span key={m} className="rounded bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground">
                        {m}
                      </span>
                    ))}
                  </div>

                  {plan.limits ? (
                    <p className="mt-2.5 flex flex-1 items-start gap-1.5 text-xs text-amber-800 dark:text-amber-300">
                      <AlertTriangleIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                      <span>{plan.limits}</span>
                    </p>
                  ) : null}

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-border/60 pt-2.5 text-xs">
                    <FreshnessBadge freshness={plan.freshness} compact />
                  </div>
                </article>
              ))}
            </div>
          </TabsContent>
        ) : null}
      </Tabs>
    </Shell>
  );
}

function RateValue({ rate }: { rate: TokenRate | null }) {
  if (!rate) return <span className="text-muted-foreground/70">—</span>;
  return (
    <Money
      cny={rate.currency === "CNY" ? rate.amount : null}
      usd={rate.currency === "USD" ? rate.amount : null}
    />
  );
}
