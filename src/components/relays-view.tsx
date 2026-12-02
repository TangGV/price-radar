"use client";

import { ArrowRightIcon, CalculatorIcon, EqualIcon, LayersIcon, ScaleIcon, ServerIcon } from "lucide-react";
import Link from "next/link";

import {
  AvailabilityStat,
  DataMark,
  DisclosureMeter,
  FilterChip,
  FreshnessBadge,
  SectionNotice,
  TierBadge,
  UpstreamBadge,
  formatQuoted,
} from "@/components/marks";
import { PageBar } from "@/components/pager";
import { PageIntro, Shell } from "@/components/page-intro";
import { useCurrency } from "@/components/providers";
import { ErrorBlock, LoadingBlock } from "@/components/states";
import { Switch } from "@/components/ui/switch";
import { useApi } from "@/components/use-api";
import { useQueryPatch } from "@/components/use-query";
import { MODEL_FAMILY_LABEL, formatRatio } from "@/lib/labels";
import type { MetaPayload, ModelFamily, Page, RelayQuote, RelayQuoteKind, RelayStationSummary } from "@/lib/types";
import { cn } from "@/lib/utils";

const FAMILIES: ModelFamily[] = ["claude", "gpt", "gemini", "grok", "domestic", "other"];

const KINDS: Array<{ id: RelayQuoteKind | ""; label: string }> = [
  { id: "", label: "全部口径" },
  { id: "channel_usd_per_mtok", label: "最低渠道 USD/1M" },
  { id: "usd_credit", label: "美元额度" },
  { id: "cny_credit", label: "人民币额度" },
  { id: "blended_ratio", label: "综合倍率" },
];

export function RelaysView({ initialQuotes, initialMeta }: { initialQuotes?: Page<RelayQuote> | null; initialMeta?: MetaPayload | null } = {}) {
  const { sp, set } = useQueryPatch();
  const { fx } = useCurrency();
  const family = sp.get("family") ?? "";
  const sort = sp.get("sort") ?? "tier";
  const kind = sp.get("kind") ?? "";
  const page = Math.max(1, Number(sp.get("page") ?? "1") || 1);
  const view = sp.get("view") === "stations" ? "stations" : "quotes";
  const meta = useApi<MetaPayload>("/api/v1/meta", initialMeta ?? null);
  const relaysCollected = meta.data?.modules.relays.mode === "collected";
  const includeStale = sp.has("includeStale") ? sp.get("includeStale") === "1" : Boolean(relaysCollected);
  const params = new URLSearchParams({ pageSize: "50", sort, page: String(page) });
  if (family) params.set("family", family);
  if (kind) params.set("kind", kind);
  if (includeStale) params.set("includeStale", "1");
  if (view === "stations") params.set("view", "stations");
  const quotes = useApi<Page<RelayQuote>>(view === "quotes" ? `/api/v1/relays?${params}` : null, initialQuotes ?? null);
  const stations = useApi<Page<RelayStationSummary>>(view === "stations" ? `/api/v1/relays?${params}` : null);
  const officialAnchor = fx?.rate ?? 7.15;

  return (
    <Shell>
      <PageIntro
        eyebrow="中转 API"
        title="按模型分组看综合倍率，不看全站最低噱头"
        aside={
          <div className="kpi-tile border-primary/25 bg-primary/[0.04] text-right">
            <p className="text-[11px] font-medium text-muted-foreground">海外模型官转直连基准</p>
            <p className="num font-mono text-lg font-bold text-primary">≈ {officialAnchor}x</p>
            <p className="text-[11px] text-muted-foreground">买官方 $1 额度约花 ¥{officialAnchor}</p>
          </div>
        }
      >
        综合倍率 = 充值倍率 × 模型倍率。海外模型口径代表「花多少人民币买官方 1 美元用量」；国产模型按官方人民币价单独折算，不可混比；缺充值倍率一律标注无法计算。
      </PageIntro>

      {/* Formula Legend Strip */}
      <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-border/75 bg-card/80 px-4 py-2.5 text-xs">
        <span className="inline-flex items-center gap-1 rounded-md bg-primary/10 px-2 py-0.5 font-semibold text-primary">
          <EqualIcon className="size-3" aria-hidden="true" />
          核对公式
        </span>
        <span className="font-mono font-semibold text-foreground">综合倍率 = 充值倍率 × 模型倍率</span>
        <span className="hidden text-border sm:inline">|</span>
        <span className="text-muted-foreground">
          低于 <strong className="num text-foreground">{officialAnchor}x</strong> 越省钱，但务必同时核对
          <strong className="text-foreground"> 上游类型 · 7日可用率 · 披露分</strong>
        </span>
      </div>

      {/* Filter & View Bar */}
      <div className="card-surface mb-5 flex flex-col gap-3 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl border border-border/80 bg-muted/50 p-1" role="group" aria-label="视图切换">
            <button
              type="button"
              aria-pressed={view === "quotes"}
              onClick={() => set({ view: null })}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all",
                view === "quotes" ? "bg-card text-foreground shadow-2xs" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <LayersIcon className="size-3.5" aria-hidden="true" />
              按模型分组
            </button>
            <button
              type="button"
              aria-pressed={view === "stations"}
              onClick={() => set({ view: "stations" })}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all",
                view === "stations" ? "bg-card text-foreground shadow-2xs" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <ServerIcon className="size-3.5" aria-hidden="true" />
              按中转站点
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label className="flex cursor-pointer items-center gap-2 font-medium text-foreground">
              <Switch checked={includeStale} onCheckedChange={(checked) => set({ includeStale: checked ? "1" : "0" })} />
              <span>包含过期</span>
            </label>
            <label className="flex items-center gap-2 font-medium text-muted-foreground">
              <span>排序</span>
              <select
                className="h-8 rounded-lg border border-border bg-background px-2.5 py-0 text-xs leading-none font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={sort}
                aria-label="排序"
                onChange={(event) => set({ sort: event.target.value === "tier" ? null : event.target.value })}
              >
                <option value="tier">披露与稳定优先</option>
                <option value="blended">只看综合倍率</option>
                <option value="availability">7 日可用率</option>
                <option value="disclosure">披露分</option>
              </select>
            </label>
          </div>
        </div>

        {relaysCollected ? (
          <SectionNotice tone="info" title="渠道价和额度价不是综合倍率">
            最低渠道是 USD/1M 标价。USD_CREDIT / CNY_CREDIT 是站内额度，不能和官方美元现金比谁更便宜，也不会算进综合倍率。观察时间超过 48 小时会标成过期。
          </SectionNotice>
        ) : null}

        <div className="flex flex-wrap gap-1.5 border-t border-border/60 pt-3" role="group" aria-label="报价口径">
          {KINDS.map((item) => (
            <FilterChip key={item.id || "all"} active={kind === item.id} onClick={() => set({ kind: item.id || null })}>
              {item.label}
            </FilterChip>
          ))}
        </div>

        <div className="flex flex-wrap gap-1.5 border-t border-border/60 pt-3" role="group" aria-label="模型族">
          <FilterChip active={!family} onClick={() => set({ family: null })}>全部模型族</FilterChip>
          {FAMILIES.map((item) => (
            <FilterChip
              key={item}
              active={family === item}
              onClick={() => set({ family: family === item ? null : item })}
            >
              {MODEL_FAMILY_LABEL[item]}
            </FilterChip>
          ))}
        </div>
      </div>

      {sort === "blended" ? (
        <SectionNotice tone="warn" className="mb-4" title="当前按纯综合倍率排序">
          样本量过少、上游未披露或逆向低倍率渠道可能排到最前面，请先核查右侧「上游」与「披露分」，不要只看低倍率直接充值。
        </SectionNotice>
      ) : null}

      {view === "quotes" && quotes.status === "loading" ? <LoadingBlock /> : null}
      {view === "quotes" && quotes.status === "error" ? <ErrorBlock message={quotes.error || "加载失败"} onRetry={quotes.reload} /> : null}

      {view === "quotes" && quotes.data ? (
        <div className="card-surface overflow-x-auto">
          <table className="w-full min-w-[920px] text-left text-sm">
            <caption className="sr-only">中转分组报价</caption>
            <thead className="border-b border-border/80 bg-muted/50 text-xs font-semibold text-muted-foreground">
              <tr>
                <th className="px-4 py-3">站点 / 分组 / 模型</th>
                <th className="px-4 py-3">综合倍率（核心）</th>
                <th className="px-4 py-3">缓存倍率</th>
                <th className="px-4 py-3">上游 / 评级</th>
                <th className="px-4 py-3">7 日可用率</th>
                <th className="px-4 py-3">披露分与状态</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {quotes.data.items.map((quote) => {
                const isCny = quote.ratioBasis === "official_cny";
                const isStale = quote.freshness === "stale";
                return (
                  <tr
                    key={quote.id}
                    className={cn(
                      "align-top transition-colors hover:bg-muted/35",
                      quote.tier === "preferred" && "bg-primary/[0.025]",
                      isStale && "opacity-75",
                    )}
                  >
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Link
                          href={`/api-transit/${quote.relayId}?quote=${quote.id}`}
                          className="font-bold text-foreground transition-colors hover:text-primary hover:underline"
                        >
                          {quote.stationName}
                        </Link>
                        <DataMark sample={quote.sample} provenance={quote.provenance} />
                      </div>
                      <p className="mt-0.5 text-sm font-medium text-foreground/90">{quote.groupName}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] font-semibold text-muted-foreground">
                          {MODEL_FAMILY_LABEL[quote.modelFamily]}
                        </span>
                        <span className="text-xs text-muted-foreground">{quote.modelName}</span>
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      {quote.quoteKind && quote.quoteKind !== "blended_ratio" ? (
                        <div className="space-y-1">
                          <p className={cn("num text-sm font-bold", isStale ? "text-muted-foreground line-through" : "text-foreground")}>
                            入 {formatQuoted(quote.inputQuote)}
                          </p>
                          <p className="num text-sm font-semibold text-foreground">出 {formatQuoted(quote.outputQuote)}</p>
                          <span className="inline-block rounded bg-amber-500/12 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-200">
                            {quote.quoteKind === "channel_usd_per_mtok" ? "最低渠道 · 不是倍率" : "站内额度 · 不是现金"}
                          </span>
                        </div>
                      ) : quote.blendedRatio == null ? (
                        <span className="inline-flex items-center rounded-md border border-destructive/30 bg-destructive/10 px-2 py-0.5 text-xs font-bold text-destructive">
                          无法计算
                        </span>
                      ) : (
                        <p className={cn("num text-xl font-bold tracking-tight", isStale ? "text-muted-foreground line-through" : "text-primary")}>
                          {formatRatio(quote.blendedRatio)}
                        </p>
                      )}
                      {quote.quoteKind && quote.quoteKind !== "blended_ratio" ? null : (
                        <>
                          <p className="num mt-1 font-mono text-[11px] text-muted-foreground">
                            充值 {formatRatio(quote.topupRatio)} × 模型 {formatRatio(quote.modelRatio)}
                          </p>
                          <span
                            className={cn(
                              "mt-1 inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold",
                              isCny
                                ? "bg-violet-500/12 text-violet-700 dark:text-violet-300"
                                : "bg-sky-500/10 text-sky-700 dark:text-sky-300",
                            )}
                          >
                            {isCny ? "国产人民币口径" : "¥ / 官方 $1 额度"}
                          </span>
                        </>
                      )}
                    </td>

                    <td className="px-4 py-3.5 text-xs whitespace-nowrap">
                      {quote.cacheDisclosed ? (
                        <div className="num space-y-1 font-mono">
                          <p className="text-foreground">读 {formatRatio(quote.cacheReadRatio)}</p>
                          <p className="text-muted-foreground">写 {formatRatio(quote.cacheWriteRatio)}</p>
                        </div>
                      ) : (
                        <span className="rounded bg-muted px-2 py-0.5 text-muted-foreground">未披露</span>
                      )}
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="flex flex-col items-start gap-1.5">
                        <UpstreamBadge upstream={quote.upstream} />
                        <TierBadge tier={quote.tier} />
                      </div>
                    </td>

                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <AvailabilityStat availability={quote.availability7d} sampleSize={quote.sampleSize7d} />
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <DisclosureMeter score={quote.disclosureScore} />
                        <FreshnessBadge freshness={quote.freshness} compact />
                      </div>
                      <p className="mt-1.5 text-[11px] leading-4 text-muted-foreground">
                        {quote.missingFields.length ? (
                          <span className="text-amber-800 dark:text-amber-300">缺：{quote.missingFields.join("、")}</span>
                        ) : (
                          <span className="text-emerald-700 dark:text-emerald-300">关键字段完整</span>
                        )}
                      </p>
                      <div className="mt-2 flex items-center gap-3 text-xs font-semibold">
                        <Link className="inline-flex items-center gap-1 text-primary hover:underline" href={`/calculator?relay=${quote.id}`}>
                          <CalculatorIcon className="size-3" aria-hidden="true" />
                          估算
                        </Link>
                        <Link className="inline-flex items-center gap-1 text-muted-foreground hover:text-primary hover:underline" href={`/pk?ids=relay-quote:${quote.id}`}>
                          <ScaleIcon className="size-3" aria-hidden="true" />
                          PK
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}

      {view === "quotes" && quotes.data ? (
        <div className="mt-4">
          <PageBar
            page={quotes.data.page}
            pageSize={quotes.data.pageSize}
            total={quotes.data.total}
            onPage={(next) => set({ page: next <= 1 ? null : String(next) }, true)}
          />
        </div>
      ) : null}

      {view === "stations" && stations.status === "loading" ? <LoadingBlock /> : null}
      {view === "stations" && stations.status === "error" ? <ErrorBlock message={stations.error || "加载失败"} onRetry={stations.reload} /> : null}

      {view === "stations" && stations.data ? (
        <div className="grid gap-4">
          {stations.data.items.map((station) => (
            <article key={station.id} className="card-interactive p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-bold tracking-tight text-foreground">
                      <Link className="transition-colors hover:text-primary" href={`/api-transit/${station.id}`}>
                        {station.name}
                      </Link>
                    </h2>
                    <TierBadge tier={station.bestTier} />
                    <DataMark sample={station.sample} provenance={station.provenance} />
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                    <span>程序：{station.software}</span>
                    <span className="text-border">|</span>
                    <span className="flex items-center gap-1.5">
                      披露分：
                      <DisclosureMeter score={station.disclosureScore} />
                    </span>
                  </div>
                </div>
                <Link
                  href={`/api-transit/${station.id}`}
                  className="group inline-flex items-center gap-1 rounded-xl border border-primary/30 bg-primary/8 px-3 py-1.5 text-xs font-semibold text-primary transition-colors hover:bg-primary hover:text-primary-foreground"
                >
                  <span>查看 {station.quoteCount} 个分组</span>
                  <ArrowRightIcon className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </Link>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
                {FAMILIES.map((item) => {
                  const range = station.familyRange[item];
                  return (
                    <div key={item} className={cn("kpi-tile", range && "border-primary/20 bg-primary/[0.03]")}>
                      <p className="text-[11px] font-medium text-muted-foreground">{MODEL_FAMILY_LABEL[item]}</p>
                      <p className={cn("num mt-1 text-sm font-bold", range ? "text-foreground" : "font-normal text-muted-foreground")}>
                        {range ? (range.min === range.max ? formatRatio(range.min) : `${formatRatio(range.min)}–${formatRatio(range.max)}`) : "未收录"}
                      </p>
                    </div>
                  );
                })}
              </div>

              <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border/60 pt-3 text-xs text-muted-foreground">
                <span>
                  最低充值：<strong className="num text-foreground">{station.minTopupCny == null ? "未披露" : `¥${station.minTopupCny}`}</strong>
                </span>
                <span>
                  退款规则：<strong className="font-medium text-foreground">{station.refundPolicy ?? "未披露"}</strong>
                </span>
              </div>
            </article>
          ))}
        </div>
      ) : null}
    </Shell>
  );
}
