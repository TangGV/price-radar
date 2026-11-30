"use client";

import { CompareBoardView } from "@/components/compare-board";
import { PageIntro, Shell } from "@/components/page-intro";
import { ErrorBlock, LoadingBlock } from "@/components/states";
import { Switch } from "@/components/ui/switch";
import { useApi } from "@/components/use-api";
import { useQueryPatch } from "@/components/use-query";
import type { CompareBoard } from "@/lib/types";

const PRODUCTS = [
  { key: "chatgpt-plus", label: "ChatGPT Plus" },
  { key: "claude-pro", label: "Claude Pro" },
  { key: "gemini-pro", label: "Gemini Pro" },
  { key: "grok-plus", label: "Grok Plus" },
];

export function CompareView() {
  const { sp, set } = useQueryPatch();
  const product = sp.get("product") ?? "chatgpt-plus";
  const research = sp.get("research") === "1";
  const state = useApi<CompareBoard>(`/api/v1/compare?product=${product}&research=${research ? "1" : "0"}`);
  return (
    <Shell>
      <PageIntro eyebrow="三列对照" title="官方、可靠渠道、任意渠道">
        三列回答的是三个问题：自己去官方要多少钱，找一个口径比较清楚的代充要多少钱，以及市场上写出的最低有货价是多少。最后一列往往包含成品号。
      </PageIntro>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {PRODUCTS.map((item) => (
          <button key={item.key} type="button" aria-pressed={product === item.key} onClick={() => set({ product: item.key })} className={`rounded-full px-3 py-1 text-sm ${product === item.key ? "bg-primary text-primary-foreground" : "bg-muted"}`}>
            {item.label}
          </button>
        ))}
        <label className="ml-auto flex items-center gap-2 text-sm">
          <Switch checked={research} onCheckedChange={(checked) => set({ research: checked ? "1" : null })} />
          研究模式
        </label>
      </div>
      {state.status === "loading" ? <LoadingBlock /> : null}
      {state.status === "error" ? <ErrorBlock message={state.error || "加载失败"} onRetry={state.reload} /> : null}
      {state.data ? <CompareBoardView board={state.data} /> : null}
    </Shell>
  );
}
