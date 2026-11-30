"use client";

import { useState } from "react";

import { FreshnessBadge, SampleMark } from "@/components/marks";
import { Money } from "@/components/money";
import { PageIntro, Shell } from "@/components/page-intro";
import { EmptyBlock, ErrorBlock } from "@/components/states";
import { Input } from "@/components/ui/input";
import { useApi } from "@/components/use-api";
import { useQueryPatch } from "@/components/use-query";
import { formatPercent, formatRatio } from "@/lib/labels";
import type { Comparable, Metric, SearchHit } from "@/lib/types";

export function PkView() {
  const { sp, set } = useQueryPatch();
  const ids = (sp.get("ids") ?? "").split(",").map((item) => item.trim()).filter(Boolean).slice(0, 3);
  const state = useApi<{ items: Comparable[] }>(ids.length ? `/api/v1/items?ids=${encodeURIComponent(ids.join(","))}` : null);
  const [q, setQ] = useState("");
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

  const items = state.data?.items ?? [];
  const labels: string[] = [];
  for (const item of items) {
    for (const metric of item.metrics) {
      if (!labels.includes(metric.label)) labels.push(metric.label);
    }
  }

  return (
    <Shell>
      <PageIntro eyebrow="并排 PK" title="最多三列，地址可以转发">
        把官方套餐、模型、订阅额度或某一条中转分组放在一起。查询串就是当前选择，复制地址能打开同一张表。示例数据仍然不是可买价格。
      </PageIntro>
      <div className="mb-4 max-w-md">
        <Input value={q} onChange={(event) => setQ(event.target.value)} placeholder={ids.length >= 3 ? "已经有 3 列" : "搜索要加入的条目"} aria-label="搜索 PK 条目" disabled={ids.length >= 3} />
        {search.status === "error" ? <p className="mt-2 text-sm text-destructive">{search.error}</p> : null}
        {search.data?.items.length ? (
          <ul className="mt-2 overflow-hidden rounded-xl border">
            {search.data.items.slice(0, 6).map((hit) => (
              <li key={hit.id}>
                <button type="button" className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-muted" onClick={() => add(hit.id)}>
                  <span>{hit.title}<span className="ml-2 text-xs text-muted-foreground">{hit.module}</span></span>
                  <span>加入</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      {state.status === "error" ? <ErrorBlock message={state.error || "加载失败"} onRetry={state.reload} /> : null}
      {!ids.length ? <EmptyBlock title="还没有列" body="搜索 ChatGPT Plus、Claude Sonnet 或某个示例中转站，加入两到三列。" /> : null}
      {items.length ? (
        <div className="overflow-x-auto rounded-2xl border">
          <table className="w-full min-w-[640px] text-left text-sm">
            <caption className="sr-only">并排比较</caption>
            <thead>
              <tr className="border-b">
                <th className="px-3 py-3 font-medium">项目</th>
                {items.map((item) => (
                  <th key={item.id} className="px-3 py-3 font-medium">
                    <span className="block">{item.title}</span>
                    <span className="block text-xs font-normal text-muted-foreground">{item.subtitle}</span>
                    <button type="button" className="mt-1 text-xs underline" onClick={() => remove(item.id)}>移除</button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr className="border-t">
                <th className="px-3 py-2 font-normal text-muted-foreground">新鲜度</th>
                {items.map((item) => <td key={item.id} className="px-3 py-2"><FreshnessBadge freshness={item.freshness} /> <SampleMark /></td>)}
              </tr>
              {labels.map((label) => (
                <tr key={label} className="border-t">
                  <th className="px-3 py-2 font-normal text-muted-foreground">{label}</th>
                  {items.map((item) => {
                    const metric = item.metrics.find((row) => row.label === label);
                    return <td key={item.id} className="px-3 py-2">{metric ? <MetricText metric={metric} /> : "—"}</td>;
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
  if (metric.kind === "pct") return formatPercent(metric.amount);
  return metric.text ?? (metric.amount == null ? "未披露" : String(metric.amount));
}
