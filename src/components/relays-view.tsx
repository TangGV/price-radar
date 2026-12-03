"use client";

import { ArrowRightIcon, LayersIcon, SearchIcon, ServerIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { BrandBadge, BrandIcon, resolveBrandKey } from "@/components/brand-icons";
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
import { PageIntro, Shell } from "@/components/page-intro";
import { PageBar } from "@/components/pager";
import { useCurrency } from "@/components/providers";
import { EmptyBlock, ErrorBlock, LoadingBlock } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useApi } from "@/components/use-api";
import { useQueryPatch } from "@/components/use-query";
import { MODEL_FAMILY_LABEL, formatRatio } from "@/lib/labels";
import type { MetaPayload, ModelFamily, Page, RelayQuote, RelayQuoteKind, RelayStationSummary } from "@/lib/types";
import { cn } from "@/lib/utils";

const FAMILIES: ModelFamily[] = ["claude", "gpt", "gemini", "grok", "domestic", "other"];

const ALL_KINDS: Array<{ id: RelayQuoteKind | ""; label: string }> = [
  { id: "", label: "全部" },
  { id: "channel_usd_per_mtok", label: "渠道价" },
  { id: "usd_credit", label: "美元额度" },
  { id: "cny_credit", label: "人民币额度" },
  { id: "blended_ratio", label: "综合倍率" },
];

export function RelaysView() {
  const { sp, set } = useQueryPatch();
  const { fx } = useCurrency();
  const family = sp.get("family") ?? "";
  const sort = sp.get("sort") ?? "tier";
  const kind = sp.get("kind") ?? "";
  const queryQ = sp.get("q") ?? "";
  const [prevQuery, setPrevQuery] = useState(queryQ);
  const [draft, setDraft] = useState(queryQ);
  if (prevQuery !== queryQ) {
    setPrevQuery(queryQ);
    setDraft(queryQ);
  }

  const page = Math.max(1, Number(sp.get("page") ?? "1") || 1);
  const view = sp.get("view") === "stations" ? "stations" : "quotes";
  const meta = useApi<MetaPayload>("/api/v1/meta");
  const metaReady = Boolean(meta.data);
  const relaysCollected = meta.data?.modules.relays.mode === "collected";
  const relaysMock = metaReady && !relaysCollected;
  const includeStale = sp.has("includeStale") ? sp.get("includeStale") === "1" : Boolean(relaysCollected);

  const params = new URLSearchParams({ pageSize: "50", sort, page: String(page) });
  if (family) params.set("family", family);
  if (kind) params.set("kind", kind);
  if (queryQ) params.set("q", queryQ);
  if (includeStale) params.set("includeStale", "1");
  if (view === "stations") params.set("view", "stations");

  const quotes = useApi<Page<RelayQuote>>(metaReady && view === "quotes" ? `/api/v1/relays?${params}` : null);
  const stations = useApi<Page<RelayStationSummary>>(metaReady && view === "stations" ? `/api/v1/relays?${params}` : null);
  const officialAnchor = fx?.rate ?? 7.15;

  const visibleKinds = relaysMock ? ALL_KINDS : ALL_KINDS.filter((k) => k.id !== "blended_ratio");
  const rows = quotes.data?.items ?? [];
  const hasBlended = rows.some((q) => !q.quoteKind || q.quoteKind === "blended_ratio");
  const hasUpstream = hasBlended && rows.some((q) => q.upstream !== "undisclosed" || (q.tier !== "unmonitored" && q.tier !== "stale"));
  const hasAvailability = hasBlended && rows.some((q) => q.availability7d != null);

  return (
    <Shell>
      <PageIntro
        title="中转 API"
        aside={
          quotes.data && view === "quotes" ? (
            <span className="num text-xs text-muted-foreground">
              共 <strong className="text-foreground">{quotes.data.total}</strong> 条
            </span>
          ) : relaysMock ? (
            <span className="num text-xs text-muted-foreground">
              官价基准 <strong className="font-mono text-primary">≈ {officialAnchor}x</strong>
            </span>
          ) : null
        }
      >
        {relaysMock
          ? `综合倍率 = 充值 × 模型，低于 ${officialAnchor}x 低于官价。`
          : "第三方渠道价与站内额度单价，额度非现金，仅同口径对比。"}
      </PageIntro>

      {/* Compact Filter Bar */}
      <form
        className="card-surface mb-4 space-y-2.5 p-3.5"
        onSubmit={(event) => {
          event.preventDefault();
          set({ q: draft.trim() || null }, true);
        }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-border/80 bg-muted/50 p-0.5" role="group" aria-label="视图切换">
            <button
              type="button"
              aria-pressed={view === "quotes"}
              onClick={() => set({ view: null })}
              className={cn(
                "inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition-all",
                view === "quotes" ? "bg-card text-foreground shadow-2xs" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <LayersIcon className="size-3.5" aria-hidden="true" />
              按模型
            </button>
            <button
              type="button"
              aria-pressed={view === "stations"}
              onClick={() => set({ view: "stations" })}
              className={cn(
                "inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition-all",
                view === "stations" ? "bg-card text-foreground shadow-2xs" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <ServerIcon className="size-3.5" aria-hidden="true" />
              按站点
            </button>
          </div>

          <div className="relative min-w-44 flex-1">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              className="h-8 pl-8 text-xs"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="搜模型或渠道…"
              aria-label="搜索中转报价"
            />
          </div>
          <Button type="submit" size="sm" className="h-8 px-3 text-xs">搜索</Button>

          <label className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground">
            <Switch checked={includeStale} onCheckedChange={(checked) => set({ includeStale: checked ? "1" : "0" })} />
            <span>含过期</span>
          </label>

          {relaysMock ? (
            <select
              className="h-8 rounded-lg border border-border bg-background px-2 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              value={sort}
              aria-label="排序"
              onChange={(event) => set({ sort: event.target.value === "tier" ? null : event.target.value })}
            >
              <option value="tier">综合优先</option>
              <option value="blended">综合倍率</option>
              <option value="availability">7日可用率</option>
              <option value="disclosure">披露分</option>
            </select>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-2.5" role="group" aria-label="筛选">
          {visibleKinds.map((item) => (
            <FilterChip key={item.id || "all"} active={kind === item.id} onClick={() => set({ kind: item.id || null }, true)}>
              {item.label}
            </FilterChip>
          ))}
          <span className="mx-1 h-4 w-px bg-border" aria-hidden="true" />
          <FilterChip active={!family} onClick={() => set({ family: null }, true)}>全部模型</FilterChip>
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

      {sort === "blended" ? (
        <SectionNotice tone="warn" className="mb-3.5">
          按纯倍率排序时，未披露或逆向渠道可能排在前列，请核对上游与披露分。
        </SectionNotice>
      ) : null}

      {view === "quotes" && quotes.status === "loading" && !quotes.data ? <LoadingBlock /> : null}
      {view === "quotes" && quotes.status === "error" && !quotes.data ? <ErrorBlock message={quotes.error || "加载失败"} onRetry={quotes.reload} /> : null}
      {view === "quotes" && quotes.status === "ready" && rows.length === 0 ? (
        <EmptyBlock title="无匹配报价" body="尝试放宽筛选或开启含过期。" />
      ) : null}

      {view === "quotes" && rows.length > 0 ? (
        <div className={cn("card-surface overflow-x-auto transition-opacity duration-150", quotes.isFetching && "opacity-70")}>
          <table className="w-full min-w-[680px] text-left text-sm">
            <caption className="sr-only">中转分组报价</caption>
            <thead className="border-b border-border/80 bg-muted/45 text-xs font-semibold text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5">模型 / 渠道</th>
                {hasBlended ? (
                  <th className="px-4 py-2.5">价格 / 综合倍率</th>
                ) : (
                  <>
                    <th className="px-4 py-2.5 text-right">输入 / 1M</th>
                    <th className="px-4 py-2.5 text-right">输出 / 1M</th>
                  </>
                )}
                <th className="px-4 py-2.5 text-right">缓存读 / 写</th>
                {hasUpstream ? <th className="px-4 py-2.5">上游 / 评级</th> : null}
                {hasAvailability ? <th className="px-4 py-2.5">7日可用率</th> : null}
                <th className="px-4 py-2.5 text-right">{hasBlended ? "披露 / 状态" : "口径 / 状态"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/65">
              {rows.map((quote) => {
                const isCny = quote.ratioBasis === "official_cny";
                const isStale = quote.freshness === "stale";
                const isCredit = Boolean(quote.quoteKind && quote.quoteKind !== "blended_ratio");
                return (
                  <tr
                    key={quote.id}
                    className={cn(
                      "ue-row align-middle",
                      quote.tier === "preferred" && "bg-primary/[0.025]",
                      isStale && "opacity-70",
                    )}
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <BrandBadge brand={resolveBrandKey({ family: quote.modelFamily, name: quote.modelName })} size="sm" />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Link
                              href={`/api-transit/${quote.relayId}?quote=${quote.id}`}
                              className="font-bold text-foreground transition-colors hover:text-primary hover:underline"
                            >
                              {quote.modelName}
                            </Link>
                            <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                              {MODEL_FAMILY_LABEL[quote.modelFamily]}
                            </span>
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                            <Link href={`/api-transit/${quote.relayId}`} className="font-medium text-foreground/80 hover:text-primary">
                              {quote.stationName}
                            </Link>
                            {!isCredit ? <span>· {quote.groupName}</span> : null}
                            <DataMark sample={quote.sample} provenance={quote.provenance} />
                          </div>
                        </div>
                      </div>
                    </td>

                    {hasBlended ? (
                      <td className="px-4 py-3 whitespace-nowrap">
                        {isCredit ? (
                          <div>
                            <p className={cn("num text-sm font-bold", isStale ? "text-muted-foreground line-through" : "text-foreground")}>
                              入 {formatQuoted(quote.inputQuote)}
                              <span className="mx-1 font-normal text-border">/</span>
                              出 {formatQuoted(quote.outputQuote)}
                            </p>
                            <span className="mt-0.5 inline-block rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                              {kindLabel(quote.quoteKind)}
                            </span>
                          </div>
                        ) : quote.blendedRatio == null ? (
                          <span className="inline-flex rounded bg-destructive/10 px-2 py-0.5 text-xs font-semibold text-destructive">
                            无法计算
                          </span>
                        ) : (
                          <div>
                            <div className="flex items-baseline gap-1.5">
                              <span className={cn("num text-lg font-bold", isStale ? "text-muted-foreground line-through" : "text-primary")}>
                                {formatRatio(quote.blendedRatio)}
                              </span>
                              <span className="text-[10px] text-muted-foreground">
                                {isCny ? "国产" : "¥/$1"}
                              </span>
                            </div>
                            <p className="num font-mono text-[11px] text-muted-foreground">
                              {formatRatio(quote.topupRatio)} × {formatRatio(quote.modelRatio)}
                            </p>
                          </div>
                        )}
                      </td>
                    ) : (
                      <>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <span className={cn("num text-base font-bold", isStale ? "text-muted-foreground line-through" : "text-foreground")}>
                            {formatQuoted(quote.inputQuote)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <span className={cn("num text-base font-bold", isStale ? "text-muted-foreground line-through" : "text-foreground")}>
                            {formatQuoted(quote.outputQuote)}
                          </span>
                        </td>
                      </>
                    )}

                    <td className="px-4 py-3 text-right text-xs whitespace-nowrap">
                      {isCredit ? (
                        quote.cacheReadQuote || quote.cacheWriteQuote ? (
                          <span className="num font-mono text-foreground">
                            {formatQuoted(quote.cacheReadQuote)}
                            <span className="mx-1 text-border">/</span>
                            <span className="text-muted-foreground">{formatQuoted(quote.cacheWriteQuote)}</span>
                          </span>
                        ) : (
                          <span className="text-muted-foreground/70">—</span>
                        )
                      ) : quote.cacheDisclosed && (quote.cacheReadRatio != null || quote.cacheWriteRatio != null) ? (
                        <span className="num font-mono text-foreground">
                          {quote.cacheReadRatio != null ? formatRatio(quote.cacheReadRatio) : "—"} / {quote.cacheWriteRatio != null ? formatRatio(quote.cacheWriteRatio) : "—"}
                        </span>
                      ) : (
                        <span className="text-muted-foreground/70">—</span>
                      )}
                    </td>

                    {hasUpstream ? (
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <UpstreamBadge upstream={quote.upstream} />
                          <TierBadge tier={quote.tier} />
                        </div>
                      </td>
                    ) : null}

                    {hasAvailability ? (
                      <td className="px-4 py-3 whitespace-nowrap">
                        <AvailabilityStat availability={quote.availability7d} sampleSize={quote.sampleSize7d} />
                      </td>
                    ) : null}

                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-2">
                        {hasBlended ? (
                          <DisclosureMeter score={quote.disclosureScore} missing={quote.missingFields} />
                        ) : (
                          <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                            {kindLabel(quote.quoteKind)}
                          </span>
                        )}
                        <FreshnessBadge freshness={quote.freshness} compact />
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
        <div className="mt-3.5">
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
        <div className="grid gap-3 md:grid-cols-2">
          {stations.data.items.map((station) => {
            const hasRanges = FAMILIES.some((item) => station.familyRange[item] != null);
            return (
              <article key={station.id} className="card-interactive flex flex-col p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <h2 className="truncate text-base font-bold text-foreground">
                      <Link className="transition-colors hover:text-primary" href={`/api-transit/${station.id}`}>
                        {station.name}
                      </Link>
                    </h2>
                    <DataMark sample={station.sample} provenance={station.provenance} />
                    {station.bestTier !== "unmonitored" ? <TierBadge tier={station.bestTier} /> : null}
                  </div>
                  <Link
                    href={`/api-transit/${station.id}`}
                    className="group inline-flex shrink-0 items-center gap-1 rounded-lg border border-border/80 bg-muted/40 px-2.5 py-1 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:text-primary"
                  >
                    <span>{station.quoteCount} 条</span>
                    <ArrowRightIcon className="size-3 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                  </Link>
                </div>

                {hasRanges ? (
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    {FAMILIES.filter((item) => station.familyRange[item] != null).map((item) => {
                      const range = station.familyRange[item]!;
                      return (
                        <div key={item} className="kpi-tile border-primary/20 bg-primary/[0.03]">
                          <p className="text-[10px] text-muted-foreground">{MODEL_FAMILY_LABEL[item]}</p>
                          <p className="num mt-0.5 text-xs font-bold text-foreground">
                            {range.min === range.max ? formatRatio(range.min) : `${formatRatio(range.min)}–${formatRatio(range.max)}`}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {station.families.map((item) => (
                      <span key={item} className="rounded bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                        {MODEL_FAMILY_LABEL[item]}
                      </span>
                    ))}
                  </div>
                )}

                {(station.minTopupCny != null || station.refundPolicy) ? (
                  <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    {station.minTopupCny != null ? (
                      <span>起充 <strong className="num text-foreground">¥{station.minTopupCny}</strong></span>
                    ) : null}
                    {station.refundPolicy ? (
                      <span>退款 <strong className="font-medium text-foreground">{station.refundPolicy}</strong></span>
                    ) : null}
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      ) : null}
    </Shell>
  );
}

function kindLabel(kind?: RelayQuoteKind) {
  if (kind === "channel_usd_per_mtok") return "渠道价";
  if (kind === "usd_credit") return "美元额度";
  if (kind === "cny_credit") return "人民币额度";
  return "综合倍率";
}
