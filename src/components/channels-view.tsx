"use client";

import {
  AlertTriangleIcon,
  ArrowRightIcon,
  EyeOffIcon,
  SearchIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { DataMark, FilterChip, FreshnessBadge, SectionNotice } from "@/components/marks";
import { Money, useNow } from "@/components/money";
import { PageIntro, Shell } from "@/components/page-intro";
import { EmptyBlock, ErrorBlock, LoadingBlock } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useApi } from "@/components/use-api";
import { useQueryPatch } from "@/components/use-query";
import { FAMILY_LABEL, formatWhen } from "@/lib/labels";
import type { ChannelGroupSummary, Page, ProductFamily } from "@/lib/types";
import { cn } from "@/lib/utils";

const PLATFORMS: ProductFamily[] = ["chatgpt", "claude", "gemini", "grok", "kiro"];

export function ChannelsView({ initialGroups }: { initialGroups?: Page<ChannelGroupSummary> | null } = {}) {
  const { sp, set } = useQueryPatch();
  const now = useNow();
  const [draft, setDraft] = useState(sp.get("q") ?? "");
  const path = `/api/v1/channels?${channelParams(sp)}`;
  const state = useApi<Page<ChannelGroupSummary>>(path, initialGroups ?? null);
  const platform = sp.get("platform") ?? "";
  const self = sp.get("self") === "1";
  const includeOos = sp.get("includeOos") === "1";
  const includeStale = sp.get("includeStale") === "1";

  return (
    <Shell>
      <PageIntro
        eyebrow="卡网订阅"
        title="第三方卡网会员、代充与卡密"
        aside={
          state.data ? (
            <div className="kpi-tile text-right">
              <p className="text-[11px] text-muted-foreground">当前命中商品组</p>
              <p className="num text-lg font-bold text-foreground">{state.data.items.length} 组</p>
            </div>
          ) : null
        }
      >
        默认仅展示平台卡网，自动排除缺货与超过 48 小时的过期低价；「质保最低价」仅统计标题明确写出质保掉订阅或封号的条目，不等于本站担保。
      </PageIntro>

      {/* Elevated Filter Toolbar */}
      <form
        className="card-surface mb-5 space-y-3.5 p-4"
        onSubmit={(event) => {
          event.preventDefault();
          set({ q: draft || null });
        }}
      >
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              className="h-9 pl-9"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="搜 Plus、Claude、成品号、Kiro…"
              aria-label="搜索卡网商品"
            />
          </div>
          <Button type="submit" size="lg">搜索</Button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="产品">
            <FilterChip active={!platform} onClick={() => set({ platform: null })}>全部</FilterChip>
            {PLATFORMS.map((item) => (
              <FilterChip
                key={item}
                active={platform === item}
                onClick={() => set({ platform: platform === item ? null : item })}
              >
                {FAMILY_LABEL[item]}
              </FilterChip>
            ))}
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <span>排序</span>
            <select
              className="h-8 rounded-lg border border-border bg-background px-2.5 py-0 text-xs leading-none font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              value={sp.get("sort") ?? "price"}
              onChange={(event) => set({ sort: event.target.value === "price" ? null : event.target.value })}
              aria-label="排序"
            >
              <option value="price">有货最低价</option>
              <option value="warranty">质保最低价</option>
              <option value="updated">更新时间</option>
              <option value="name">名称</option>
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border/60 pt-3 text-xs font-medium text-foreground">
          <label className="flex cursor-pointer items-center gap-2">
            <Switch checked={self} onCheckedChange={(checked) => set({ self: checked ? "1" : null })} />
            <span>显示自建站</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2">
            <Switch checked={includeOos} onCheckedChange={(checked) => set({ includeOos: checked ? "1" : null })} />
            <span>缺货参与最低价</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2">
            <Switch checked={includeStale} onCheckedChange={(checked) => set({ includeStale: checked ? "1" : null })} />
            <span>过期参与最低价</span>
          </label>
        </div>

        {includeOos || includeStale ? (
          <SectionNotice tone="danger">
            研究开关已打开：缺货或过期的低价可能排到最前，请仅作数据核对，不要当成可买价。
          </SectionNotice>
        ) : null}
      </form>

      {state.status === "loading" ? <LoadingBlock /> : null}
      {state.status === "error" ? <ErrorBlock message={state.error || "加载失败"} onRetry={state.reload} /> : null}
      {state.status === "ready" && state.data?.items.length === 0 ? (
        <EmptyBlock title="这个筛选下没有商品组" body="换一个产品筛选，或者打开「显示自建站」再看。" />
      ) : null}

      {state.status === "ready" && state.data ? (
        <div className="grid gap-4">
          {state.data.items.map((group) => {
            const warrantyGap =
              group.lowest && group.warrantyLowest && group.warrantyLowest.priceCny > group.lowest.priceCny
                ? Math.round((group.warrantyLowest.priceCny - group.lowest.priceCny) * 100) / 100
                : null;
            return (
              <article key={group.id} className="card-interactive overflow-hidden p-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-md bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                        {FAMILY_LABEL[group.platform]}
                      </span>
                      {group.tags.map((tag) => (
                        <span key={tag} className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                          {tag}
                        </span>
                      ))}
                      <DataMark sample={group.sample} provenance={group.provenance} className="ml-1" />
                    </div>
                    <h2 className="mt-2 text-lg font-bold tracking-tight text-foreground">
                      <Link href={`/channels/${group.id}`} className="transition-colors hover:text-primary">
                        {group.name}
                      </Link>
                    </h2>
                    <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">{group.subtitle}</p>
                  </div>

                  <Link
                    href={`/channels/${group.id}`}
                    className="group inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl border border-primary/30 bg-primary/8 px-3.5 py-2 text-xs font-semibold text-primary transition-colors hover:bg-primary hover:text-primary-foreground"
                  >
                    <span>查看全部 {group.listingCount} 条报价</span>
                    <ArrowRightIcon className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                  </Link>
                </div>

                {/* Highlighted KPI Grid */}
                <dl className="mt-4 grid gap-3 sm:grid-cols-3">
                  <div className="kpi-tile">
                    <dt className="flex items-center justify-between gap-2 text-xs font-medium text-muted-foreground">
                      <span>有货最低价</span>
                      {group.lowest ? <FreshnessBadge freshness={group.lowest.freshness} compact /> : null}
                    </dt>
                    <dd className="mt-1.5 flex items-baseline gap-2">
                      <span className={cn("num text-2xl font-bold tracking-tight", group.lowest ? "text-foreground" : "text-base text-muted-foreground")}>
                        {group.lowest ? <Money cny={group.lowest.priceCny} /> : "暂无可买价"}
                      </span>
                    </dd>
                    {group.lowestWarrantyWeak ? (
                      <p className="mt-1.5 inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                        <AlertTriangleIcon className="size-3 shrink-0" aria-hidden="true" />
                        该最低价质保偏弱
                      </p>
                    ) : (
                      <p className="mt-1 text-xs text-muted-foreground">
                        {group.lowest ? group.lowest.shopName : "缺货或已过期已拦截"}
                      </p>
                    )}
                  </div>

                  <div className={cn("kpi-tile", group.warrantyLowest && "border-primary/25 bg-primary/[0.04]")}>
                    <dt className="flex items-center justify-between gap-1.5 text-xs font-medium text-muted-foreground">
                      <span className="flex items-center gap-1 text-primary">
                        <ShieldCheckIcon className="size-3.5" aria-hidden="true" />
                        质保最低价
                      </span>
                      {warrantyGap ? (
                        <span className="num rounded bg-primary/12 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                          +<Money cny={warrantyGap} /> 换质保
                        </span>
                      ) : null}
                    </dt>
                    <dd className="mt-1.5">
                      <span className={cn("num text-2xl font-bold tracking-tight", group.warrantyLowest ? "text-primary" : "text-base text-muted-foreground")}>
                        {group.warrantyLowest ? <Money cny={group.warrantyLowest.priceCny} /> : "未披露"}
                      </span>
                    </dd>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {group.warrantyLowest ? `${group.warrantyLowest.shopName} · 掉订阅/封号` : "仅统计写明掉订阅或封号"}
                    </p>
                  </div>

                  <div className="kpi-tile">
                    <dt className="text-xs font-medium text-muted-foreground">库存与核对时间</dt>
                    <dd className="mt-1.5 flex items-center gap-2 text-sm font-semibold">
                      <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
                        <span className="size-2 rounded-full bg-emerald-500" aria-hidden="true" />
                        有货 {group.inStockCount}
                      </span>
                      <span className="text-border">/</span>
                      <span className="text-muted-foreground">缺货 {group.outOfStockCount}</span>
                    </dd>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {group.lowest ? `${group.lowest.shopName} · ${now ? formatWhen(group.lowest.updatedAt, now) : "核对中"}` : "当前无有效在售条目"}
                    </p>
                  </div>
                </dl>

                {/* Excluded Low-Price Traps & Hidden Self-Hosted Notice */}
                {group.cheaperExcluded.length > 0 || group.selfHostedCheaperHidden ? (
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border/60 pt-3 text-xs">
                    {group.cheaperExcluded.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-1.5 text-muted-foreground">
                        <span className="inline-flex items-center gap-1 font-semibold text-destructive">
                          <ShieldAlertIcon className="size-3.5" aria-hidden="true" />
                          已拦截更低价：
                        </span>
                        {group.cheaperExcluded.map((item) => (
                          <span
                            key={item.listingId}
                            className="inline-flex items-center gap-1 rounded-md border border-destructive/20 bg-destructive/6 px-2 py-0.5"
                          >
                            <span className="num font-semibold line-through">
                              <Money cny={item.priceCny} />
                            </span>
                            <span className="text-destructive">({item.reasons[0]})</span>
                          </span>
                        ))}
                      </div>
                    ) : null}
                    {group.selfHostedCheaperHidden ? (
                      <span className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/60 px-2 py-0.5 text-muted-foreground">
                        <EyeOffIcon className="size-3" aria-hidden="true" />
                        存在更低自建站报价（默认隐藏）
                      </span>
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

function channelParams(sp: URLSearchParams) {
  const next = new URLSearchParams();
  const q = sp.get("q");
  const platform = sp.get("platform");
  if (q) next.set("q", q);
  if (platform) next.set("platform", platform);
  if (sp.get("self") === "1") next.set("shopKind", "platform,self_hosted");
  if (sp.get("includeOos") === "1") next.set("includeOos", "1");
  if (sp.get("includeStale") === "1") next.set("includeStale", "1");
  if (sp.get("sort")) next.set("sort", sp.get("sort") || "");
  next.set("pageSize", "50");
  return next.toString();
}
