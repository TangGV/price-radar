"use client";

import Link from "next/link";
import { useState } from "react";

import { FreshnessBadge, SampleMark } from "@/components/marks";
import { Money } from "@/components/money";
import { PageIntro, Shell } from "@/components/page-intro";
import { EmptyBlock, ErrorBlock, LoadingBlock } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useApi } from "@/components/use-api";
import { useQueryPatch } from "@/components/use-query";
import { FAMILY_LABEL, formatWhen } from "@/lib/labels";
import type { ChannelGroupSummary, Page, ProductFamily } from "@/lib/types";
import { useNow } from "@/components/money";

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
      <PageIntro eyebrow="卡网订阅" title="第三方卡网里的会员和卡密">
        本站不卖这些东西。默认只看平台卡网，自建站关掉。外层最低价只取有货且未过期的报价；质保最低价只统计写明掉订阅或封号的条目，不等于本站担保。
      </PageIntro>
      <form
        className="mb-4 flex flex-col gap-3 rounded-2xl border p-3"
        onSubmit={(event) => {
          event.preventDefault();
          set({ q: draft || null });
        }}
      >
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="搜 Plus、成品号、Kiro" aria-label="搜索卡网商品" />
          <Button type="submit">搜索</Button>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="产品">
          <FilterChip active={!platform} onClick={() => set({ platform: null })}>全部</FilterChip>
          {PLATFORMS.map((item) => (
            <FilterChip key={item} active={platform === item} onClick={() => set({ platform: platform === item ? null : item })}>
              {FAMILY_LABEL[item]}
            </FilterChip>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <label className="flex items-center gap-2">
            <Switch checked={self} onCheckedChange={(checked) => set({ self: checked ? "1" : null })} />
            显示自建站
          </label>
          <label className="flex items-center gap-2">
            <Switch checked={includeOos} onCheckedChange={(checked) => set({ includeOos: checked ? "1" : null })} />
            缺货也参与最低价
          </label>
          <label className="flex items-center gap-2">
            <Switch checked={includeStale} onCheckedChange={(checked) => set({ includeStale: checked ? "1" : null })} />
            过期也参与最低价
          </label>
          <label className="flex items-center gap-2">
            排序
            <select className="h-8 rounded-lg border bg-background px-2" value={sp.get("sort") ?? "price"} onChange={(event) => set({ sort: event.target.value === "price" ? null : event.target.value })} aria-label="排序">
              <option value="price">有货最低价</option>
              <option value="warranty">质保最低价</option>
              <option value="updated">更新时间</option>
              <option value="name">名称</option>
            </select>
          </label>
        </div>
        {(includeOos || includeStale) && <p className="text-sm text-destructive">研究开关已打开。缺货或过期的低价可能获胜，不要当成可买价。</p>}
      </form>
      {state.status === "loading" ? <LoadingBlock /> : null}
      {state.status === "error" ? <ErrorBlock message={state.error || "加载失败"} onRetry={state.reload} /> : null}
      {state.status === "ready" && state.data?.items.length === 0 ? <EmptyBlock title="这个筛选下没有商品组" body="换一个产品，或者打开自建站再看。" /> : null}
      {state.status === "ready" && state.data ? (
        <div className="grid gap-3">
          {state.data.items.map((group) => (
            <article key={group.id} className="rounded-2xl bg-card p-4 ring-1 ring-foreground/10">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-muted-foreground">{FAMILY_LABEL[group.platform]} · {group.tags.join(" · ")}</p>
                  <h2 className="text-lg font-semibold">
                    <Link href={`/channels/${group.id}`} className="hover:underline">{group.name}</Link>
                  </h2>
                  <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{group.subtitle}</p>
                </div>
                <SampleMark />
              </div>
              <dl className="mt-4 grid gap-3 sm:grid-cols-3">
                <div>
                  <dt className="text-xs text-muted-foreground">有货最低价</dt>
                  <dd className="num text-xl font-semibold">{group.lowest ? <Money cny={group.lowest.priceCny} /> : "暂无"}</dd>
                  {group.lowest ? <FreshnessBadge freshness={group.lowest.freshness} /> : null}
                  {group.lowestWarrantyWeak ? <p className="mt-1 text-xs text-amber-800 dark:text-amber-200">这条最低价的质保偏弱</p> : null}
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">质保最低价</dt>
                  <dd className="num text-xl font-semibold">{group.warrantyLowest ? <Money cny={group.warrantyLowest.priceCny} /> : "未披露"}</dd>
                  <p className="text-xs text-muted-foreground">只统计掉订阅或封号</p>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">库存</dt>
                  <dd className="text-sm">有货 {group.inStockCount} · 缺货 {group.outOfStockCount}</dd>
                  <p className="text-xs text-muted-foreground">{group.lowest ? `${group.lowest.shopName} · ${now ? formatWhen(group.lowest.updatedAt, now) : "核对时间"}` : "没有可买报价"}</p>
                </div>
              </dl>
              {group.cheaperExcluded.length ? (
                <p className="mt-3 text-xs text-muted-foreground">
                  更低但没获胜：{group.cheaperExcluded.map((item) => `${item.priceCny} 元（${item.reasons[0]}）`).join("；")}
                </p>
              ) : null}
              {group.selfHostedCheaperHidden ? <p className="mt-1 text-xs text-muted-foreground">有自建站报价更低，当前默认隐藏。</p> : null}
              <div className="mt-3">
                <Link href={`/channels/${group.id}`} className="text-sm font-medium underline">查看 {group.listingCount} 条渠道</Link>
              </div>
            </article>
          ))}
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

function FilterChip({ active, children, onClick }: { active: boolean; children: React.ReactNode; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={active} onClick={onClick} className={`rounded-full px-3 py-1 text-sm ${active ? "bg-primary text-primary-foreground" : "bg-muted"}`}>
      {children}
    </button>
  );
}
