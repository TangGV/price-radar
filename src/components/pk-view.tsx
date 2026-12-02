"use client";

import { CheckIcon, CopyIcon, PlusIcon, ScaleIcon, SearchIcon, SparklesIcon, XIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { DataMark, FreshnessBadge } from "@/components/marks";
import { Money } from "@/components/money";
import { PageIntro, Shell } from "@/components/page-intro";
import { EmptyBlock, ErrorBlock } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useApi } from "@/components/use-api";
import { useQueryPatch } from "@/components/use-query";
import { formatPercent, formatRatio } from "@/lib/labels";
import type { Comparable, Metric, SearchHit } from "@/lib/types";
import { cn } from "@/lib/utils";

const QUICK_PRESETS = [
  {
    title: "ChatGPT Plus：官方 vs 代充 vs 成品号",
    ids: "official-plan:op-chatgpt-plus,channel-group:cg-plus-recharge,channel-group:cg-plus-finished",
  },
  {
    title: "Claude Sonnet：官方 API vs 官转 vs 订阅转",
    ids: "official-model:om-sonnet,relay-quote:rq-chenghai-claude,relay-quote:rq-beiwan-claude",
  },
  {
    title: "订阅额度包横向对比：Plus vs Claude Pro vs 通义",
    ids: "coding-plan:cp-chatgpt-plus,coding-plan:cp-claude-pro,coding-plan:cp-qwen",
  },
];

export function PkView({ initialItems, initialIds }: { initialItems?: Comparable[] | null; initialIds?: string[] } = {}) {
  const { sp, set } = useQueryPatch();
  const ids = (sp.get("ids") ?? "").split(",").map((item) => item.trim()).filter(Boolean).slice(0, 3);
  const state = useApi<{ items: Comparable[] }>(
    ids.length ? `/api/v1/items?ids=${encodeURIComponent(ids.join(","))}` : null,
    initialItems && initialIds && ids.join(",") === initialIds.join(",") ? { items: initialItems } : null,
  );
  const [q, setQ] = useState("");
  const [copied, setCopied] = useState(false);
  const search = useApi<{ items: SearchHit[] }>(q.trim() ? `/api/v1/search?q=${encodeURIComponent(q.trim())}` : null);

  function add(id: string) {
    if (ids.includes(id) || ids.length >= 3) return;
    set({ ids: [...ids, id].join(",") });
    setQ("");
  }
  function remove(id: string) {
    const next = ids.filter((item) => item !== id);
    set({ ids: next.length ? next.join(",") : null });
  }
  async function copyShareUrl() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      toast.success("已复制当前 PK 对比链接");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("复制失败，请直接复制浏览器地址栏");
    }
  }

  const items = state.data?.items ?? [];
  const labels: string[] = [];
  for (const item of items) {
    for (const metric of item.metrics) {
      if (!labels.includes(metric.label)) labels.push(metric.label);
    }
  }

  return (
    <Shell>
      <PageIntro
        eyebrow="并排 PK"
        title="最多三列横向对比，链接可直接转发"
        aside={
          ids.length > 0 ? (
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={copyShareUrl}>
                {copied ? <CheckIcon className="size-3.5 text-emerald-600" aria-hidden="true" /> : <CopyIcon className="size-3.5" aria-hidden="true" />}
                <span>{copied ? "已复制链接" : "复制分享链接"}</span>
              </Button>
              <Button variant="ghost" size="sm" onClick={() => set({ ids: null })}>
                清空
              </Button>
            </div>
          ) : null
        }
      >
        把官方套餐、卡网分组、官方 API 或中转分组拖到同一张表里并排核对。所有选择实时写入 URL 查询串，转发地址即可复现同一张对比表。
      </PageIntro>

      {/* Search & Slot Bar */}
      <div className="card-surface mb-5 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative max-w-md flex-1">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              className="h-9 pl-9"
              value={q}
              onChange={(event) => setQ(event.target.value)}
              placeholder={ids.length >= 3 ? "已满 3 列，移除一列后再添加" : "搜索 ChatGPT Plus、Claude、澄海、Kiro 加入对比…"}
              aria-label="搜索 PK 条目"
              disabled={ids.length >= 3}
            />
          </div>
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <ScaleIcon className="size-3.5 text-primary" aria-hidden="true" />
            <span>已选</span>
            <span className="num font-bold text-foreground">{ids.length} / 3</span>
            <span>列</span>
          </div>
        </div>

        {search.status === "error" ? <p className="mt-2 text-xs text-destructive">{search.error}</p> : null}
        {search.data?.items.length ? (
          <ul className="mt-3 divide-y divide-border/70 overflow-hidden rounded-xl border border-border/80 bg-background">
            {search.data.items.slice(0, 6).map((hit) => {
              const already = ids.includes(hit.id);
              return (
                <li key={hit.id}>
                  <button
                    type="button"
                    disabled={already}
                    className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-sm transition-colors hover:bg-muted/70 disabled:opacity-50"
                    onClick={() => add(hit.id)}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="shrink-0 rounded bg-primary/10 px-1.5 py-0.5 text-[11px] font-semibold text-primary">
                        {hit.module}
                      </span>
                      <span className="truncate font-medium text-foreground">{hit.title}</span>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-primary">
                      {already ? "已在表中" : (
                        <>
                          <PlusIcon className="size-3.5" aria-hidden="true" />
                          加入对比
                        </>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>

      {state.status === "error" ? <ErrorBlock message={state.error || "加载失败"} onRetry={state.reload} /> : null}

      {!ids.length ? (
        <EmptyBlock
          title="还没有加入对比列"
          body="在上方搜索任意官方套餐、卡网分组或中转站加入对比，或者直接点下面预设组合一键体验。"
          action={
            <div className="mt-2 flex flex-wrap gap-2">
              {QUICK_PRESETS.map((preset) => (
                <button
                  key={preset.title}
                  type="button"
                  onClick={() => set({ ids: preset.ids })}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-primary/30 bg-primary/8 px-3 py-2 text-xs font-semibold text-primary transition-colors hover:bg-primary hover:text-primary-foreground"
                >
                  <SparklesIcon className="size-3.5" aria-hidden="true" />
                  <span>{preset.title}</span>
                </button>
              ))}
            </div>
          }
        />
      ) : null}

      {items.length > 0 ? (
        <div className="card-surface overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <caption className="sr-only">并排比较</caption>
            <thead>
              <tr className="border-b border-border/80 bg-muted/40 align-top">
                <th className="w-40 px-4 py-4 text-xs font-semibold text-muted-foreground">对比维度</th>
                {items.map((item) => (
                  <th key={item.id} className="px-4 py-4 font-normal">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link href={item.href} className="block text-base font-bold text-foreground hover:text-primary hover:underline">
                          {item.title}
                        </Link>
                        <span className="mt-0.5 block text-xs text-muted-foreground">{item.subtitle}</span>
                      </div>
                      <button
                        type="button"
                        aria-label={`移除 ${item.title}`}
                        className="rounded-lg p-1 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                        onClick={() => remove(item.id)}
                      >
                        <XIcon className="size-4" aria-hidden="true" />
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              <tr className="bg-card">
                <th className="px-4 py-3 text-xs font-semibold text-muted-foreground">新鲜度与标识</th>
                {items.map((item) => (
                  <td key={item.id} className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <FreshnessBadge freshness={item.freshness} compact />
                      <DataMark sample={item.sample} provenance={item.provenance} />
                    </div>
                  </td>
                ))}
              </tr>
              {labels.map((label, idx) => (
                <tr key={label} className={cn(idx % 2 === 1 && "bg-muted/25")}>
                  <th className="px-4 py-3 text-xs font-semibold text-muted-foreground">{label}</th>
                  {items.map((item) => {
                    const metric = item.metrics.find((row) => row.label === label);
                    const isPrice = metric && (metric.kind === "money-cny" || metric.kind === "money-usd" || metric.kind === "ratio");
                    return (
                      <td key={item.id} className={cn("px-4 py-3", isPrice && "num text-base font-bold text-foreground")}>
                        {metric ? <MetricText metric={metric} /> : <span className="text-muted-foreground">—</span>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </Shell>
  );
}

function MetricText({ metric }: { metric: Metric }) {
  if (metric.kind === "money-cny") return metric.amount == null ? metric.text ?? "未披露" : <Money cny={metric.amount} />;
  if (metric.kind === "money-usd") return metric.amount == null ? metric.text ?? "未披露" : <Money usd={metric.amount} />;
  if (metric.kind === "ratio") return metric.amount == null ? metric.text ?? "未披露" : formatRatio(metric.amount);
  if (metric.kind === "pct") return <span className="num font-semibold">{formatPercent(metric.amount)}</span>;
  return metric.text ?? (metric.amount == null ? "未披露" : String(metric.amount));
}
