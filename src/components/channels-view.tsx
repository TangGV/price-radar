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

import { BrandBadge, BrandIcon, resolveBrandKey } from "@/components/brand-icons";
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

export function ChannelsView() {
  const { sp, set } = useQueryPatch();
  const now = useNow();
  const [draft, setDraft] = useState(sp.get("q") ?? "");
  const path = `/api/v1/channels?${channelParams(sp)}`;
  const state = useApi<Page<ChannelGroupSummary>>(path);
  const platform = sp.get("platform") ?? "";
  const self = sp.get("self") === "1";
  const includeOos = sp.get("includeOos") === "1";
  const includeStale = sp.get("includeStale") === "1";

  return (
    <Shell>
      <PageIntro
        title="卡网订阅"
        aside={
          state.data ? (
            <span className="num text-xs font-medium text-muted-foreground">
              共 <strong className="text-foreground">{state.data.items.length}</strong> 组
            </span>
          ) : null
        }
      >
        默认仅看平台有货，自动过滤缺货与 48h 过期低价。
      </PageIntro>

      {/* Compact Filter Bar */}
      <form
        className="card-surface mb-4 space-y-2.5 p-3.5"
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
          <div className="flex items-center gap-2">
            <select
              className="h-9 rounded-lg border border-border bg-background px-2.5 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              value={sp.get("sort") ?? "price"}
              onChange={(event) => set({ sort: event.target.value === "price" ? null : event.target.value })}
              aria-label="排序"
            >
              <option value="price">有货最低价</option>
              <option value="warranty">质保最低价</option>
              <option value="updated">最新更新</option>
              <option value="name">名称</option>
            </select>
            <Button type="submit" size="sm" className="h-9 px-4">搜索</Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-border/60 pt-2.5">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="产品">
            <FilterChip active={!platform} onClick={() => set({ platform: null })}>全部</FilterChip>
            {PLATFORMS.map((item) => (
              <FilterChip
                key={item}
                active={platform === item}
                onClick={() => set({ platform: platform === item ? null : item })}
              >
                <BrandIcon brand={resolveBrandKey({ family: item })} className="size-3" />
                {FAMILY_LABEL[item]}
              </FilterChip>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-medium text-muted-foreground">
            <label className="flex cursor-pointer items-center gap-1.5 hover:text-foreground">
              <Switch checked={self} onCheckedChange={(checked) => set({ self: checked ? "1" : null })} />
              <span>自建站</span>
            </label>
            <label className="flex cursor-pointer items-center gap-1.5 hover:text-foreground">
              <Switch checked={includeOos} onCheckedChange={(checked) => set({ includeOos: checked ? "1" : null })} />
              <span>含缺货</span>
            </label>
            <label className="flex cursor-pointer items-center gap-1.5 hover:text-foreground">
              <Switch checked={includeStale} onCheckedChange={(checked) => set({ includeStale: checked ? "1" : null })} />
              <span>含过期</span>
            </label>
          </div>
        </div>

        {includeOos || includeStale ? (
          <SectionNotice tone="danger">
            已包含缺货或过期样本，仅供核对，勿作可买价。
          </SectionNotice>
        ) : null}
      </form>

      {state.status === "loading" && !state.data ? <LoadingBlock /> : null}
      {state.status === "error" && !state.data ? <ErrorBlock message={state.error || "加载失败"} onRetry={state.reload} /> : null}
      {state.status === "ready" && state.data?.items.length === 0 ? (
        <EmptyBlock title="暂无匹配商品" body="尝试切换平台筛选或开启自建站。" />
      ) : null}

      {state.data && state.data.items.length > 0 ? (
        <div className={cn("grid gap-3 transition-opacity duration-150 md:grid-cols-2", state.isFetching && "opacity-70")}>
          {state.data.items.map((group) => {
            const warrantyGap =
              group.lowest && group.warrantyLowest && group.warrantyLowest.priceCny > group.lowest.priceCny
                ? Math.round((group.warrantyLowest.priceCny - group.lowest.priceCny) * 100) / 100
                : null;
            return (
              <article key={group.id} className="card-interactive flex flex-col p-4">
                {/* Title Row */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 flex-1 items-start gap-2.5">
                    <BrandBadge brand={resolveBrandKey({ family: group.platform, name: group.name })} size="md" className="mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[11px] font-semibold text-primary">
                          {FAMILY_LABEL[group.platform]}
                        </span>
                        <DataMark sample={group.sample} provenance={group.provenance} />
                      </div>
                      <h2 className="mt-1 truncate text-base font-bold tracking-tight text-foreground">
                        <Link href={`/channels/${group.id}`} className="transition-colors hover:text-primary">
                          {group.name}
                        </Link>
                      </h2>
                      <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground" title={group.subtitle}>
                        {group.subtitle}
                      </p>
                    </div>
                  </div>
                  <Link
                    href={`/channels/${group.id}`}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-border/80 bg-muted/40 px-2.5 py-1 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:bg-primary/8 hover:text-primary"
                  >
                    <span>{group.listingCount} 条</span>
                    <ArrowRightIcon className="size-3" aria-hidden="true" />
                  </Link>
                </div>

                {/* Focused Price Row */}
                <div className="mt-3 flex flex-wrap items-end justify-between gap-3 rounded-xl bg-muted/40 px-3.5 py-2.5 dark:bg-muted/25">
                  <div>
                    <p className="text-[11px] text-muted-foreground">有货最低</p>
                    <div className="mt-0.5 flex items-baseline gap-2">
                      <span className={cn("num text-2xl font-bold tracking-tight", group.lowest ? "text-foreground" : "text-sm font-medium text-muted-foreground")}>
                        {group.lowest ? <Money cny={group.lowest.priceCny} /> : "暂无在售"}
                      </span>
                      {group.lowestWarrantyWeak ? (
                        <span className="inline-flex items-center gap-0.5 rounded bg-rose-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700 dark:text-rose-300">
                          <AlertTriangleIcon className="size-2.5" aria-hidden="true" />
                          弱质保
                        </span>
                      ) : null}
                    </div>
                    {group.lowest ? (
                      <p className="mt-0.5 max-w-44 truncate text-[11px] text-muted-foreground" title={group.lowest.shopName}>
                        {group.lowest.shopName}
                      </p>
                    ) : null}
                  </div>

                  {group.warrantyLowest ? (
                    <div className="text-right">
                      <p className="inline-flex items-center gap-1 text-[11px] font-medium text-primary">
                        <ShieldCheckIcon className="size-3" aria-hidden="true" />
                        质保最低
                        {warrantyGap ? (
                          <span className="num rounded bg-primary/12 px-1 py-0.5 text-[10px] font-semibold">
                            +<Money cny={warrantyGap} />
                          </span>
                        ) : null}
                      </p>
                      <p className="num mt-0.5 text-xl font-bold text-primary">
                        <Money cny={group.warrantyLowest.priceCny} />
                      </p>
                      <p className="mt-0.5 max-w-40 truncate text-[11px] text-muted-foreground" title={group.warrantyLowest.shopName}>
                        {group.warrantyLowest.shopName}
                      </p>
                    </div>
                  ) : null}
                </div>

                {/* Footer Status & Intercepted Strip */}
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-300">
                      <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                      有货 {group.inStockCount}
                    </span>
                    {group.outOfStockCount > 0 ? <span>缺货 {group.outOfStockCount}</span> : null}
                    {group.lowest ? (
                      <>
                        <FreshnessBadge freshness={group.lowest.freshness} compact />
                        {now ? <span>{formatWhen(group.lowest.updatedAt, now)}</span> : null}
                      </>
                    ) : null}
                  </div>

                  {(group.cheaperExcluded.length > 0 || group.selfHostedCheaperHidden) ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {group.cheaperExcluded.slice(0, 2).map((item) => (
                        <span
                          key={item.listingId}
                          title={`已过滤更低价：${item.reasons.join("、")}`}
                          className="inline-flex items-center gap-1 rounded bg-destructive/8 px-1.5 py-0.5 text-[10px] text-destructive"
                        >
                          <ShieldAlertIcon className="size-2.5" aria-hidden="true" />
                          <span className="num line-through"><Money cny={item.priceCny} /></span>
                          <span>{item.reasons[0]}</span>
                        </span>
                      ))}
                      {group.selfHostedCheaperHidden ? (
                        <span className="inline-flex items-center gap-1 rounded bg-muted px-1.5 py-0.5 text-[10px]">
                          <EyeOffIcon className="size-2.5" aria-hidden="true" />
                          有更低自建站
                        </span>
                      ) : null}
                    </div>
                  ) : null}
                </div>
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
