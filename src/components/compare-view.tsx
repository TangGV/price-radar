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

export function CompareView() {
  const { sp, set } = useQueryPatch();
  const product = sp.get("product") ?? "chatgpt-plus";
  const research = sp.get("research") === "1";
  const state = useApi<CompareBoard>(`/api/v1/compare?product=${product}&research=${research ? "1" : "0"}`);

  return (
    <Shell>
      <PageIntro title="三列对照">
        并排对照官方最低区、可靠代充与全网最低。
      </PageIntro>

      <div className="card-surface mb-4 flex flex-wrap items-center justify-between gap-2.5 p-3">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="选择产品">
          {PRODUCTS.map((item) => (
            <FilterChip key={item.key} active={product === item.key} onClick={() => set({ product: item.key })}>
              {item.label}
            </FilterChip>
          ))}
        </div>

        <label
          title="包含缺货与过期样本"
          className={cn(
            "flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors",
            research
              ? "border-destructive/40 bg-destructive/10 text-destructive"
              : "border-border/80 bg-muted/40 text-muted-foreground hover:text-foreground",
          )}
        >
          <FlaskConicalIcon className="size-3.5 shrink-0" aria-hidden="true" />
          <span>研究模式</span>
          <Switch checked={research} onCheckedChange={(checked) => set({ research: checked ? "1" : null })} />
        </label>
      </div>

      {state.status === "loading" && !state.data ? <LoadingBlock /> : null}
      {state.status === "error" && !state.data ? <ErrorBlock message={state.error || "加载失败"} onRetry={state.reload} /> : null}
      {state.data ? (
        <div className={cn("transition-opacity duration-150", state.isFetching && "opacity-75")}>
          <CompareBoardView board={state.data} />
        </div>
      ) : null}
    </Shell>
  );
}
