"use client";

import { CollectedMark } from "@/components/marks";
import { PageIntro, Shell } from "@/components/page-intro";
import { ErrorBlock, LoadingBlock } from "@/components/states";
import { useApi } from "@/components/use-api";
import { useQueryPatch } from "@/components/use-query";
import type { ForumPriceSignal, Page } from "@/lib/types";

export function SignalsView() {
  const { sp, set } = useQueryPatch();
  const q = sp.get("q") ?? "";
  const site = sp.get("site") ?? "";
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (site) params.set("site", site);
  params.set("pageSize", "50");
  const state = useApi<Page<ForumPriceSignal>>(`/api/v1/signals?${params.toString()}`);

  return (
    <Shell>
      <PageIntro eyebrow="研究层" title="论坛线索" aside={<CollectedMark />}>
        这些是 NodeSeek、V2EX、LINUX.DO 上的公开帖子和评论，只用来看口风。它们不是卡网库存、官方标价、官方 API 单价或中转倍率，默认不进入最低价。现有采集项目也抽不出那四类正式价格。
      </PageIntro>
      <form
        className="mb-4 flex flex-wrap gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          set({ q: String(data.get("q") ?? ""), site: String(data.get("site") ?? "") });
        }}
      >
        <input
          name="q"
          defaultValue={q}
          placeholder="搜标题或摘录"
          className="h-9 min-w-48 flex-1 rounded-lg border border-input bg-background px-3 text-sm"
        />
        <select name="site" defaultValue={site} className="h-9 rounded-lg border border-input bg-background px-2 text-sm">
          <option value="">全部站点</option>
          <option value="nodeseek">NodeSeek</option>
          <option value="v2ex">V2EX</option>
          <option value="linux.do">LINUX.DO</option>
        </select>
        <button type="submit" className="h-9 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground">
          筛选
        </button>
      </form>
      {state.status === "loading" ? <LoadingBlock label="正在读取论坛线索" /> : null}
      {state.status === "error" ? <ErrorBlock message={state.error || "加载失败"} onRetry={state.reload} /> : null}
      {state.status === "ready" && state.data && state.data.items.length === 0 ? (
        <p className="rounded-xl border border-dashed px-4 py-8 text-sm text-muted-foreground">
          现在没有线索。四个正式价格模块仍使用示例夹具，并继续标 SAMPLE。把 lead-scraper 的 CSV 映射成 <span className="font-mono">data/imported/latest.json</span> 后，用 <span className="font-mono">PRICE_DATA_SOURCE=file</span> 读取。
        </p>
      ) : null}
      {state.status === "ready" && state.data && state.data.items.length > 0 ? (
        <div className="grid gap-3">
          {state.data.items.map((signal) => (
            <article key={signal.id} id={signal.id} className="card-surface p-4">
              <div className="flex flex-wrap items-center gap-2">
                <CollectedMark />
                <span className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">{signal.sourceSite}</span>
                <span className="text-[11px] text-muted-foreground">{signal.recordType === "comment" ? "评论" : "主题"}</span>
                <span className="text-[11px] text-muted-foreground">置信度 {signal.confidence}</span>
              </div>
              <h2 className="mt-2 text-base font-semibold">
                <a href={signal.sourceUrl} className="hover:text-primary hover:underline" rel="noreferrer">
                  {signal.title}
                </a>
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                {signal.author ? `${signal.author} · ` : ""}
                {signal.publishedAt ?? signal.collectedAt}
                {signal.moduleHint !== "unknown" ? ` · 可能相关：${signal.moduleHint}` : ""}
              </p>
              {signal.excerpt ? <p className="mt-2 text-sm leading-6 text-muted-foreground">{signal.excerpt}</p> : null}
              {signal.extracted?.priceCny != null ? (
                <p className="mt-2 text-xs text-amber-800 dark:text-amber-200">
                  标题里提到约 {signal.extracted.priceCny} 元。这是口头数字，没有库存和购买链接，不能当可买价。
                </p>
              ) : null}
            </article>
          ))}
        </div>
      ) : null}
    </Shell>
  );
}
