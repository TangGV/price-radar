"use client";

import {
  ArrowRightIcon,
  BadgeCheckIcon,
  CpuIcon,
  ExternalLinkIcon,
  GlobeIcon,
  RadioIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  ShoppingBagIcon,
  StoreIcon,
  ZapIcon,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import type { HomeOverview } from "@/app/api/v1/home/route";
import { BrandBadge, BrandIcon, resolveBrandKey, type BrandKey } from "@/components/brand-icons";
import { CompareBoardView } from "@/components/compare-board";
import { FreshnessBadge, WarrantyBadge } from "@/components/marks";
import { HomeSeoHeading } from "@/components/home-seo-heading";
import { Money } from "@/components/money";
import { Shell } from "@/components/page-intro";
import { useCurrency } from "@/components/providers";
import { EmptyBlock, ErrorBlock } from "@/components/states";
import { prefetchApi, useApi } from "@/components/use-api";
import { useQueryPatch } from "@/components/use-query";
import { DELIVERY_LABEL, SHOP_LABEL, formatMoney } from "@/lib/labels";
import type { ChannelListing, CompareBoard, Page } from "@/lib/types";
import { cn } from "@/lib/utils";

const PRODUCTS: Array<{ key: string; label: string; brand: BrandKey }> = [
  { key: "chatgpt-plus", label: "ChatGPT Plus", brand: "openai" },
  { key: "claude-pro", label: "Claude Pro", brand: "claude" },
  { key: "gemini-pro", label: "Gemini Pro", brand: "gemini" },
  { key: "grok-plus", label: "Grok Plus", brand: "grok" },
];

type BucketKey = "all" | "recharge" | "account" | "tools";

const BUCKET_TABS: Array<{ key: BucketKey; label: string }> = [
  { key: "all", label: "热门" },
  { key: "recharge", label: "正价代充" },
  { key: "account", label: "成品号" },
  { key: "tools", label: "工具与高阶" },
];

export function HomeView() {
  const { sp, set } = useQueryPatch();
  const { currency, fx } = useCurrency();
  const product = sp.get("product") ?? "chatgpt-plus";
  const [bucket, setBucket] = useState<BucketKey>("all");

  const boardState = useApi<CompareBoard>(`/api/v1/compare?product=${product}`);
  const offersState = useApi<Page<ChannelListing>>(`/api/v1/channels?view=listings&compareKey=${product}&pageSize=6`);
  const overviewState = useApi<HomeOverview>("/api/v1/home");

  const board = boardState.data;
  const offers = offersState.data?.items ?? [];
  const overview = overviewState.data;
  const hasFullCompare = Boolean(board && (board.official.item || board.reliable.item));
  const rate = fx?.rate ?? board?.fx.rate ?? 7.15;
  const lowestPrice = offers[0]?.priceCny ?? board?.anyChannel.priceCny ?? null;
  const heroListing = offers[0] ?? null;
  const spotlightUpdating = Boolean(board && (boardState.isFetching || offersState.isFetching));
  const activeProduct = PRODUCTS.find((p) => p.key === product) ?? PRODUCTS[0];
  const bucketItems = overview?.channelBuckets[bucket] ?? [];

  function warmProduct(key: string) {
    prefetchApi(`/api/v1/compare?product=${key}`);
    prefetchApi(`/api/v1/channels?view=listings&compareKey=${key}&pageSize=6`);
  }

  const paths = [
    {
      href: "/channels",
      title: "卡网订阅",
      stat: overview ? `${overview.counts.channelGroups} 组在售` : "在售低价",
      icon: ShoppingBagIcon,
      accent: "text-primary bg-primary/10",
    },
    {
      href: "/official-prices",
      title: "官方订阅",
      stat: overview && overview.counts.officialPlans > 0 ? `${overview.counts.officialPlans} 个套餐` : "各地区标价",
      icon: GlobeIcon,
      accent: "text-teal-700 bg-teal-500/10 dark:text-teal-300",
    },
    {
      href: "/official-api",
      title: "官方 API",
      stat: overview ? `${overview.counts.officialModels.toLocaleString("zh-CN")} 条单价` : "百万 Token",
      icon: CpuIcon,
      accent: "text-violet-700 bg-violet-500/10 dark:text-violet-300",
    },
    {
      href: "/api-transit",
      title: "中转 API",
      stat: overview ? `${overview.counts.relayQuotes.toLocaleString("zh-CN")} 条渠道` : "渠道与倍率",
      icon: RadioIcon,
      accent: "text-sky-700 bg-sky-500/10 dark:text-sky-300",
    },
  ];

  return (
    <Shell>
      <HomeSeoHeading />
      {/* Top Product Switcher with Official Brand Icons */}
      <div className="mb-5 flex min-h-11 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          className="inline-flex flex-wrap items-center gap-1 rounded-2xl border border-border/80 bg-muted/70 p-1"
          role="tablist"
          aria-label="热门订阅"
        >
          {PRODUCTS.map((item) => {
            const active = product === item.key;
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={active}
                onMouseEnter={() => warmProduct(item.key)}
                onFocus={() => warmProduct(item.key)}
                onClick={() => set({ product: item.key })}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-sm font-semibold transition-colors duration-150",
                  active
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted-foreground hover:bg-card/80 hover:text-foreground",
                )}
              >
                <BrandIcon brand={item.brand} className="size-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex min-h-7 flex-wrap items-center gap-3 text-xs text-muted-foreground">
          {overview ? (
            <span className="inline-flex items-center gap-2 rounded-full border border-border/80 bg-card px-3 py-1">
              <span className="size-1.5 rounded-full bg-teal-600 dark:bg-teal-400" aria-hidden="true" />
              <span className="num">
                实时监控 <strong className="font-semibold text-foreground">{overview.counts.channelGroups}</strong> 组卡网 ·{" "}
                <strong className="font-semibold text-foreground">{overview.counts.channelListings}</strong> 条报价
              </span>
            </span>
          ) : (
            <span className="inline-block h-7 w-52 animate-pulse rounded-full bg-muted/70" aria-hidden="true" />
          )}
          <span className="num font-mono text-muted-foreground" title={`汇率参考 ${board?.fx.asOf ?? ""}`}>
            $1 = ¥{rate}
          </span>
        </div>
      </div>

      {/* Tier 1: Live Subscription Spotlight (Height-Locked, Zero Jump) */}
      {boardState.status === "error" && !board ? (
        <ErrorBlock message={boardState.error || "加载失败"} onRetry={boardState.reload} />
      ) : null}

      {!board && boardState.status === "loading" ? (
        <div className="grid min-h-[364px] gap-4 lg:grid-cols-[340px_1fr]">
          <div className="card-surface animate-pulse bg-card/70" />
          <div className="card-surface animate-pulse bg-card/70" />
        </div>
      ) : null}

      {board ? (
        <section className={cn("transition-opacity duration-150", spotlightUpdating && "opacity-75")}>
          {hasFullCompare ? (
            <CompareBoardView board={board} hideTitle />
          ) : (
            <div className="space-y-3">
              <div className="grid gap-4 lg:min-h-[364px] lg:grid-cols-[340px_1fr]">
                {/* Hero Lowest Price Card */}
                <article className="card-surface hero-card-tint flex flex-col overflow-hidden border-t-[3px] border-t-primary">
                  <div className="flex flex-1 flex-col p-5 sm:p-6">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
                        <BrandIcon brand={activeProduct.brand} className="size-3.5" />
                        <span>{board.label} 最低价</span>
                      </span>
                      {board.anyChannel.item ? <FreshnessBadge freshness={board.anyChannel.item.freshness} compact /> : null}
                    </div>

                    {board.anyChannel.item ? (
                      <>
                        <div className="mt-3.5 flex flex-wrap items-baseline gap-2.5">
                          <p className="num text-4xl font-bold tracking-tight text-foreground sm:text-[42px] sm:leading-none">
                            <Money cny={board.anyChannel.priceCny} />
                          </p>
                          {board.anyChannel.priceCny != null ? (
                            <span className="num font-mono text-xs text-muted-foreground">
                              ≈{" "}
                              {currency === "CNY"
                                ? formatMoney(board.anyChannel.priceCny / rate, "USD")
                                : formatMoney(board.anyChannel.priceCny, "CNY")}
                            </span>
                          ) : null}
                        </div>

                        <div className="mt-4 flex items-center justify-between gap-2 border-t border-border/65 pt-3.5 text-xs">
                          <span className="inline-flex min-w-0 items-center gap-1.5 text-sm font-semibold text-foreground">
                            <StoreIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                            <span className="truncate">{board.anyChannel.item.shopName}</span>
                          </span>
                          <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                            {SHOP_LABEL[board.anyChannel.item.shopKind]}
                          </span>
                        </div>
                        <p className="mt-1.5 line-clamp-2 min-h-10 text-xs leading-5 text-muted-foreground" title={board.anyChannel.item.productTitle}>
                          {board.anyChannel.item.productTitle}
                        </p>
                        <div className="mt-3 flex flex-wrap items-center gap-1.5">
                          <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                            {DELIVERY_LABEL[board.anyChannel.item.deliveryType]}
                          </span>
                          <WarrantyBadge scope={board.anyChannel.item.warrantyScope} />
                        </div>

                        {heroListing?.purchaseUrl ? (
                          <a
                            href={heroListing.purchaseUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-auto inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground shadow-xs transition-opacity duration-150 hover:opacity-90"
                          >
                            <span>前往最低价原站</span>
                            <ExternalLinkIcon className="size-3.5" aria-hidden="true" />
                          </a>
                        ) : null}
                      </>
                    ) : (
                      <div className="mt-5 flex-1">
                        <p className="text-lg font-semibold text-muted-foreground">暂无在售</p>
                      </div>
                    )}
                  </div>

                  {board.anyChannel.item ? (
                    <Link
                      href={`/channels/${board.anyChannel.item.groupId}`}
                      className="flex items-center justify-between border-t border-border/65 bg-muted/30 px-5 py-2.5 text-xs font-semibold text-foreground transition-colors hover:bg-primary/[0.06] hover:text-primary sm:px-6"
                    >
                      <span>查看全部报价明细</span>
                      <ArrowRightIcon className="size-3.5" aria-hidden="true" />
                    </Link>
                  ) : null}
                </article>

                {/* Live Offers Board */}
                <div className="card-surface flex flex-col overflow-hidden">
                  <div className="flex items-center justify-between border-b border-border/70 px-5 py-3">
                    <div className="flex items-center gap-2">
                      <BrandBadge brand={activeProduct.brand} size="xs" />
                      <h2 className="text-sm font-bold text-foreground">{board.label} 实时在售</h2>
                      {offers.length > 0 ? (
                        <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                          低价前 {Math.min(5, offers.length)} 家
                        </span>
                      ) : null}
                    </div>
                    <Link
                      href={`/channels?platform=${product.split("-")[0]}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                    >
                      <span>全部报价</span>
                      <ArrowRightIcon className="size-3" aria-hidden="true" />
                    </Link>
                  </div>

                  {offers.length > 0 ? (
                    <div className="flex-1 overflow-x-auto">
                      <table className="w-full text-left text-xs sm:text-sm">
                        <tbody className="divide-y divide-border/60">
                          {offers.slice(0, 5).map((item, idx) => {
                            const gap =
                              lowestPrice != null && item.priceCny != null && item.priceCny > lowestPrice
                                ? Math.round((item.priceCny - lowestPrice) * 100) / 100
                                : null;
                            return (
                              <tr key={item.id} className="ue-row group">
                                <td className="w-10 py-3 pl-5 pr-1">
                                  <span
                                    className={cn(
                                      "num inline-flex size-5 items-center justify-center rounded-md text-[11px] font-bold",
                                      idx === 0
                                        ? "bg-primary/12 text-primary"
                                        : "bg-muted text-muted-foreground",
                                    )}
                                  >
                                    {idx + 1}
                                  </span>
                                </td>
                                <td className="w-36 px-3 py-3 whitespace-nowrap">
                                  <div className="flex items-baseline gap-1.5">
                                    <span className={cn("num text-base font-bold", idx === 0 ? "text-primary" : "text-foreground")}>
                                      <Money cny={item.priceCny} />
                                    </span>
                                    {idx === 0 ? (
                                      <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                                        最低
                                      </span>
                                    ) : gap ? (
                                      <span className="num text-[10px] text-muted-foreground">
                                        +<Money cny={gap} />
                                      </span>
                                    ) : null}
                                  </div>
                                </td>
                                <td className="px-3 py-3">
                                  <p className="font-semibold text-foreground">{item.shopName}</p>
                                  <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground" title={item.productTitle}>
                                    {item.productTitle}
                                  </p>
                                </td>
                                <td className="hidden w-16 px-3 py-3 whitespace-nowrap sm:table-cell">
                                  <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground/85">
                                    {DELIVERY_LABEL[item.deliveryType]}
                                  </span>
                                </td>
                                <td className="w-24 py-3 pl-3 pr-5 text-right whitespace-nowrap">
                                  <a
                                    href={item.purchaseUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 rounded-lg border border-transparent px-2.5 py-1 text-xs font-semibold text-primary transition-colors duration-150 group-hover:border-primary/25 group-hover:bg-primary/8"
                                  >
                                    <span>原站</span>
                                    <ExternalLinkIcon className="size-3" aria-hidden="true" />
                                  </a>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  ) : offersState.status === "loading" ? (
                    <div className="space-y-3 p-5">
                      {[1, 2, 3, 4, 5].map((i) => (
                        <div key={i} className="h-11 animate-pulse rounded-xl bg-muted/60" />
                      ))}
                    </div>
                  ) : (
                    <div className="p-5">
                      <EmptyBlock title="暂无在售报价" body="当前筛选下无未过期有货条目。" />
                    </div>
                  )}
                </div>
              </div>

              {board.excludedCheaper.length > 0 ? (
                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-destructive/20 bg-destructive/[0.035] px-4 py-2 text-xs">
                  <span className="inline-flex items-center gap-1 font-semibold text-destructive">
                    <ShieldAlertIcon className="size-3.5" aria-hidden="true" />
                    已过滤更低价
                  </span>
                  {board.excludedCheaper.map((item) => (
                    <span
                      key={item.listingId}
                      title={item.productTitle}
                      className="inline-flex items-center gap-1 rounded-md border border-border/70 bg-card px-2 py-0.5"
                    >
                      <span className="num font-semibold text-muted-foreground line-through">
                        <Money cny={item.priceCny} />
                      </span>
                      <span className="text-destructive">{item.reasons[0]}</span>
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          )}
        </section>
      ) : null}

      {/* Tier 2: Popular Subscriptions Grid with Instant Category Switch */}
      <section className="mt-9">
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="inline-flex items-center gap-2 text-base font-bold text-foreground sm:text-lg">
              <ZapIcon className="size-4 text-primary" aria-hidden="true" />
              <span>热门低价直达</span>
            </h2>
            <div className="inline-flex items-center gap-0.5 rounded-xl border border-border/80 bg-muted/70 p-0.5" role="tablist" aria-label="品类切换">
              {BUCKET_TABS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  aria-selected={bucket === t.key}
                  onClick={() => setBucket(t.key)}
                  className={cn(
                    "rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors duration-150",
                    bucket === t.key
                      ? "bg-card text-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <Link
            href="/channels"
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
          >
            <span>全部{overview ? ` ${overview.counts.channelGroups} 组` : ""}</span>
            <ArrowRightIcon className="size-3.5" aria-hidden="true" />
          </Link>
        </div>

        {overview ? (
          <div className="ue-fade grid min-h-[314px] gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {bucketItems.map((group) => {
              const brandKey = resolveBrandKey({ family: group.platform, name: group.name });
              return (
                <Link
                  key={group.id}
                  href={`/channels/${group.id}`}
                  className="card-interactive group flex h-[150px] flex-col justify-between p-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <BrandBadge brand={brandKey} size="sm" />
                        <span className="text-[11px] font-medium text-muted-foreground">
                          {group.lowest ? DELIVERY_LABEL[group.lowest.deliveryType] : "在售"}
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-700 dark:text-teal-300">
                        <span className="size-1.5 rounded-full bg-teal-600 dark:bg-teal-400" aria-hidden="true" />
                        有货 {group.inStockCount}
                      </span>
                    </div>
                    <h3 className="mt-2.5 truncate text-sm font-bold text-foreground transition-colors group-hover:text-primary">
                      {group.name}
                    </h3>
                  </div>

                  <div className="flex items-end justify-between gap-2 border-t border-border/60 pt-3">
                    <div className="min-w-0">
                      <p className="num text-2xl font-bold tracking-tight text-foreground">
                        {group.lowest ? <Money cny={group.lowest.priceCny} /> : "—"}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                        {group.lowest?.shopName ?? "暂无报价"}
                      </p>
                    </div>
                    <ArrowRightIcon
                      className="mb-1 size-4 shrink-0 text-muted-foreground transition-colors duration-150 group-hover:text-primary"
                      aria-hidden="true"
                    />
                  </div>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <div key={i} className="card-surface h-[150px] animate-pulse bg-card/70" />
            ))}
          </div>
        )}
      </section>

      {/* Tier 3: Reliable / Warranty Official-Recharge Picks */}
      <section className="mt-9">
        <div className="mb-3.5 flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex flex-wrap items-baseline gap-2.5">
            <h2 className="inline-flex items-center gap-2 text-base font-bold text-foreground sm:text-lg">
              <ShieldCheckIcon className="size-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
              <span>靠谱质保 · 正价代充精选</span>
            </h2>
            <span className="text-xs text-muted-foreground">筛出标题明确带质保/正价直充的在售低价，排除日抛与试用</span>
          </div>
          <Link href="/channels?sort=warranty" className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
            <span>按质保查看全部</span>
            <ArrowRightIcon className="size-3.5" aria-hidden="true" />
          </Link>
        </div>

        {overview ? (
          overview.reliableDeals.length > 0 ? (
            <div className="ue-fade card-surface overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <caption className="sr-only">靠谱质保与正价代充精选</caption>
                <thead className="border-b border-border/80 bg-muted/45 text-xs font-semibold text-muted-foreground">
                  <tr>
                    <th className="px-5 py-3">商品 / 店铺</th>
                    <th className="px-4 py-3">靠谱信号</th>
                    <th className="px-4 py-3 text-right">当前低价</th>
                    <th className="px-5 py-3 text-right">直达</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/65">
                  {overview.reliableDeals.map((deal) => {
                    const brandKey = resolveBrandKey({ family: deal.platform, name: deal.groupName });
                    return (
                      <tr key={deal.listingId} className="ue-row group">
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-3">
                            <BrandBadge brand={brandKey} size="md" />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <Link
                                  href={`/channels/${deal.groupId}`}
                                  className="font-bold text-foreground transition-colors hover:text-primary"
                                >
                                  {deal.groupName}
                                </Link>
                                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                                  <StoreIcon className="size-3" aria-hidden="true" />
                                  {deal.shopName}
                                </span>
                              </div>
                              <p className="mt-0.5 line-clamp-1 max-w-md text-xs text-muted-foreground" title={deal.productTitle}>
                                {deal.productTitle}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {deal.signals.map((sig) => (
                              <span
                                key={sig}
                                className={cn(
                                  "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium",
                                  sig === "保封号" || sig === "保订阅" || sig === "有质保"
                                    ? "border-teal-600/25 bg-teal-500/10 text-teal-800 dark:text-teal-300"
                                    : "border-primary/20 bg-primary/8 text-primary",
                                )}
                              >
                                <BadgeCheckIcon className="size-3 shrink-0" aria-hidden="true" />
                                {sig}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <span className="num text-lg font-bold text-foreground">
                            <Money cny={deal.priceCny} />
                          </span>
                        </td>
                        <td className="px-5 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2 text-xs font-semibold">
                            <a
                              href={deal.purchaseUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg bg-primary/10 px-2.5 py-1 text-primary transition-colors hover:bg-primary hover:text-primary-foreground"
                            >
                              <span>去原站</span>
                              <ExternalLinkIcon className="size-3" aria-hidden="true" />
                            </a>
                            <Link
                              href={`/channels/${deal.groupId}`}
                              className="text-muted-foreground transition-colors hover:text-foreground"
                            >
                              比价
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyBlock title="暂无匹配质保代充" body="前往卡网列表查看全部报价。" />
          )
        ) : (
          <div className="card-surface h-[440px] animate-pulse bg-card/70" />
        )}
      </section>

      {/* Tier 4: Active Multi-Product Card Shops Directory */}
      <section className="mt-9">
        <div className="mb-3.5 flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex flex-wrap items-baseline gap-2.5">
            <h2 className="inline-flex items-center gap-2 text-base font-bold text-foreground sm:text-lg">
              <StoreIcon className="size-4 text-primary" aria-hidden="true" />
              <span>活跃卡网导航</span>
            </h2>
            <span className="text-xs text-muted-foreground">按在售品类与质保覆盖整理，点击直看该店全部报价</span>
          </div>
          <Link href="/channels" className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
            <span>全部卡网</span>
            <ArrowRightIcon className="size-3.5" aria-hidden="true" />
          </Link>
        </div>

        {overview ? (
          <div className="ue-fade grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {overview.activeShops.map((shop) => (
              <Link
                key={shop.name}
                href={`/channels?q=${encodeURIComponent(shop.name)}`}
                className="card-interactive group flex h-[156px] flex-col justify-between p-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-bold text-foreground transition-colors group-hover:text-primary" title={shop.name}>
                        {shop.displayName}
                      </h3>
                      {shop.host ? (
                        <p className="mt-0.5 truncate font-mono text-[11px] text-muted-foreground">{shop.host}</p>
                      ) : null}
                    </div>
                    {shop.warrantyCount > 0 ? (
                      <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-teal-500/10 px-2 py-0.5 text-[10px] font-semibold text-teal-800 dark:text-teal-300">
                        <ShieldCheckIcon className="size-2.5" aria-hidden="true" />
                        质保 {shop.warrantyCount}
                      </span>
                    ) : null}
                  </div>

                  <div className="mt-2.5 flex flex-wrap gap-1">
                    {shop.categories.map((cat) => {
                      const b = resolveBrandKey({ name: cat });
                      return (
                        <span
                          key={cat}
                          className="inline-flex items-center gap-1 rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-medium text-foreground/85"
                        >
                          <BrandIcon brand={b} className="size-2.5 opacity-80" />
                          <span className="max-w-24 truncate">{cat}</span>
                        </span>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-2.5 text-xs">
                  <span className="text-muted-foreground">
                    在售 <strong className="num text-foreground">{shop.groupCount}</strong> 类 ·{" "}
                    <strong className="num text-primary"><Money cny={shop.minPriceCny} /></strong> 起
                  </span>
                  <ArrowRightIcon
                    className="size-3.5 shrink-0 text-muted-foreground transition-colors duration-150 group-hover:text-primary"
                    aria-hidden="true"
                  />
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <div key={i} className="card-surface h-[156px] animate-pulse bg-card/70" />
            ))}
          </div>
        )}
      </section>

      {/* Tier 5: Compact 4-Board Directory Bar */}
      <section className="mt-9">
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {paths.map((item) => {
            const Icon = item.icon;
            return (
              <Link key={item.href} href={item.href} className="card-interactive group flex items-center gap-3.5 p-4">
                <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl", item.accent)}>
                  <Icon className="size-4.5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center justify-between text-sm font-bold text-foreground">
                    <span>{item.title}</span>
                    <ArrowRightIcon className="size-3.5 text-muted-foreground transition-colors duration-150 group-hover:text-primary" aria-hidden="true" />
                  </p>
                  <p className="num mt-0.5 truncate text-xs text-muted-foreground">{item.stat}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </Shell>
  );
}
