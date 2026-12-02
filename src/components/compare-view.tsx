"use client";

import { FlaskConicalIcon } from "lucide-react";

import { CompareBoardView } from "@/components/compare-board";
import { FilterChip } from "@/components/marks";
import { PageIntro, Shell } from "@/components/page-intro";
import { ErrorBlock, LoadingBlock } from "@/components/states";
import { Switch } from "@/components/ui/switch";
import { useApi } from "@/components/use-api";
import { useQueryPatch } from "@/components/use-query";
import type { CompareBoard } from "@/lib/types";
import { cn } from "@/lib/utils";

const PRODUCTS = [
  { key: "chatgpt-plus", label: "ChatGPT Plus" },
  { key: "claude-pro", label: "Claude Pro" },
  { key: "gemini-pro", label: "Gemini Pro" },
  { key: "grok-plus", label: "Grok Plus" },
];

export function CompareView({ initialBoard }: { initialBoard?: CompareBoard | null } = {}) {
  const { sp, set } = useQueryPatch();
  const product = sp.get("product") ?? "chatgpt-plus";
  const research = sp.get("research") === "1";
  const state = useApi<CompareBoard>(`/api/v1/compare?product=${product}&research=${research ? "1" : "0"}`, initialBoard ?? null);

  return (
    <Shell>
      <PageIntro eyebrow="三列对照" title="官方、可靠渠道、任意渠道">
        三列回答三个不同问题：自己去官方低价区要花多少钱、找口径清晰的代充要花多少钱，以及市场上标出的最低有货价（常含成品号）是多少。
      </PageIntro>

      <div className="card-surface mb-5 flex flex-wrap items-center justify-between gap-3 p-3.5">
        <div className="flex flex-wrap gap-2" role="group" aria-label="选择产品">
          {PRODUCTS.map((item) => (
            <FilterChip key={item.key} active={product === item.key} onClick={() => set({ product: item.key })}>
              {item.label}
            </FilterChip>
          ))}
        </div>

        <label
          className={cn(
            "flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors sm:text-sm",
            research
              ? "border-destructive/40 bg-destructive/10 text-destructive"
              : "border-border/80 bg-muted/40 text-foreground hover:bg-muted",
          )}
        >
          <FlaskConicalIcon className="size-3.5 shrink-0" aria-hidden="true" />
          <span>研究模式（含缺货与过期）</span>
          <Switch checked={research} onCheckedChange={(checked) => set({ research: checked ? "1" : null })} />
        </label>
      </div>

      {state.status === "loading" ? <LoadingBlock /> : null}
      {state.status === "error" ? <ErrorBlock message={state.error || "加载失败"} onRetry={state.reload} /> : null}
      {state.data ? <CompareBoardView board={state.data} /> : null}
    </Shell>
  );
}
