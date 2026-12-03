"use client";

import {
  ArrowRightIcon,
  CpuIcon,
  ExternalLinkIcon,
  GlobeIcon,
  RadioIcon,
  ShieldAlertIcon,
  ShoppingBagIcon,
  ZapIcon,
} from "lucide-react";
import Link from "next/link";

import { CompareBoardView } from "@/components/compare-board";
import { FreshnessBadge, WarrantyBadge } from "@/components/marks";
import { Money } from "@/components/money";
import { Shell } from "@/components/page-intro";
import { EmptyBlock, ErrorBlock, LoadingBlock } from "@/components/states";
import { useApi } from "@/components/use-api";
import { useQueryPatch } from "@/components/use-query";
import { DELIVERY_LABEL, SHOP_LABEL } from "@/lib/labels";
import type { ChannelListing, CompareBoard, Page } from "@/lib/types";
import { cn } from "@/lib/utils";

const PRODUCTS = [
  { key: "chatgpt-plus", label: "ChatGPT Plus" },
  { key: "claude-pro", label: "Claude Pro" },
  { key: "gemini-pro", label: "Gemini Pro" },
  { key: "grok-plus", label: "Grok Plus" },
];

const PATHS = [
  {
    href: "/channels",
    title: "卡网订阅",
    note: "在售最低价与质保",
    icon: ShoppingBagIcon,
    accent: "text-primary bg-primary/10",
  },
  {
    href: "/official-prices",
    title: "官方订阅",
    note: "各地区官价与门槛",
    icon: GlobeIcon,
    accent: "text-teal-700 bg-teal-500/10 dark:text-teal-300",
  },
  {
    href: "/official-api",
    title: "官方 API",
    note: "百万 Token 单价",
    icon: CpuIcon,
    accent: "text-violet-700 bg-violet-500/10 dark:text-violet-300",
  },
  {
    href: "/api-transit",
    title: "中转 API",
    note: "渠道价与倍率",
    icon: RadioIcon,
    accent: "text-sky-700 bg-sky-500/10 dark:text-sky-300",
  },
];

export function HomeView() {
  const { sp, set } = useQueryPatch();
  const product = sp.get("product") ?? "chatgpt-plus";
  const boardState = useApi<CompareBoard>(`/api/v1/compare?product=${product}`);
  const offersState = useApi<Page<ChannelListing>>(`/api/v1/channels?view=listings&compareKey=${product}&pageSize=6`);

  const board = boardState.data;
  const offers = offersState.data?.items ?? [];
  const hasFullCompare = Boolean(board && (board.official.item || board.reliable.item));

  return (
    <Shell>
      {/* Product Switcher Bar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="热门订阅">
          {PRODUCTS.map((item) => {
            const active = product === item.key;
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => set({ product: item.key })}
                className={cn(
                  "rounded-xl border px-3.5 py-1.5 text-sm font-semibold transition-all",
                  active
                    ? "border-primary bg-primary text-primary-foreground shadow-2xs"
                    : "border-border/80 bg-card text-foreground hover:border-primary/40 hover:bg-muted/60",
                )}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {board ? (
          <span className="num font-mono text-xs text-muted-foreground" title={`汇率参考 ${board.fx.asOf}`}>
            $1 = ¥{board.fx.rate}
          </span>
        ) : null}
      </div>

      {/* Main Live Pricing Section */}
      {boardState.status === "loading" ? <LoadingBlock /> : null}
      {boardState.status === "error" ? <ErrorBlock message={boardState.error || "加载失败"} onRetry={boardState.reload} /> : null}

      {boardState.status === "ready" && board ? (
        hasFullCompare ? (
          <CompareBoardView board={board} hideTitle />
        ) : (
          <div className="space-y-3">
            <div className="grid gap-3.5 lg:grid-cols-[320px_1fr]">
              {/* Direct Lowest Price Highlight */}
              <article className="card-surface flex flex-col overflow-hidden border-t-[3px] border-t-primary">
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
                      <ZapIcon className="size-3.5" aria-hidden="true" />
                      在售最低价
                    </span>
                    {board.anyChannel.item ? <FreshnessBadge freshness={board.anyChannel.item.freshness} compact /> : null}
                  </div>

                  {board.anyChannel.item ? (
                    <>
                      <p className="num mt-3 text-4xl font-bold tracking-tight text-foreground">
                        <Money cny={board.anyChannel.priceCny} />
                      </p>
                      <div className="mt-3 flex items-center justify-between gap-2 border-t border-border/60 pt-3 text-xs">
                        <span className="truncate font-semibold text-foreground">{board.anyChannel.item.shopName}</span>
                        <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                          {SHOP_LABEL[board.anyChannel.item.shopKind]}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted-foreground" title={board.anyChannel.item.productTitle}>
                        {board.anyChannel.item.productTitle}
                      </p>
                      <div className="mt-3 flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                          {DELIVERY_LABEL[board.anyChannel.item.deliveryType]}
                        </span>
                        <WarrantyBadge scope={board.anyChannel.item.warrantyScope} />
                      </div>
                    </>
                  ) : (
                    <div className="mt-4 flex-1">
                      <p className="text-lg font-semibold text-muted-foreground">暂无在售</p>
                    </div>
                  )}
                </div>

                {board.anyChannel.item ? (
                  <Link
                    href={`/channels/${board.anyChannel.item.groupId}`}
                    className="group flex items-center justify-between border-t border-border/60 bg-muted/25 px-5 py-2.5 text-xs font-semibold text-primary hover:bg-primary/8"
                  >
                    <span>查看全部报价</span>
                    <ArrowRightIcon className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                  </Link>
                ) : null}
              </article>

              {/* Direct Live Offers Table */}
              <div className="card-surface flex flex-col overflow-hidden">
                <div className="flex items-center justify-between border-b border-border/70 px-4 py-2.5">
                  <h2 className="text-xs font-semibold text-foreground">{board.label} 实时在售</h2>
                  <Link
                    href={`/channels?platform=${product.split("-")[0]}`}
                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                  >
                    <span>更多</span>
                    <ArrowRightIcon className="size-3" aria-hidden="true" />
                  </Link>
                </div>

                {offers.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs sm:text-sm">
                      <tbody className="divide-y divide-border/60">
                        {offers.slice(0, 5).map((item, idx) => (
                          <tr key={item.id} className="transition-colors hover:bg-muted/30">
                            <td className="px-4 py-2.5 whitespace-nowrap">
                              <span className={cn("num text-base font-bold", idx === 0 ? "text-primary" : "text-foreground")}>
                                <Money cny={item.priceCny} />
                              </span>
                            </td>
                            <td className="px-3 py-2.5">
                              <p className="font-semibold text-foreground">{item.shopName}</p>
                              <p className="line-clamp-1 text-xs text-muted-foreground" title={item.productTitle}>
                                {item.productTitle}
                              </p>
                            </td>
                            <td className="hidden px-3 py-2.5 whitespace-nowrap sm:table-cell">
                              <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] font-medium text-foreground">
                                {DELIVERY_LABEL[item.deliveryType]}
                              </span>
                            </td>
                            <td className="px-4 py-2.5 text-right whitespace-nowrap">
                              <a
                                href={item.purchaseUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                              >
                                <span>原站</span>
                                <ExternalLinkIcon className="size-3" aria-hidden="true" />
                              </a>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : offersState.status === "loading" ? (
                  <div className="p-4 text-xs text-muted-foreground">加载中…</div>
                ) : (
                  <div className="p-4">
                    <EmptyBlock title="暂无在售报价" body="当前筛选下无未过期有货条目。" />
                  </div>
                )}
              </div>
            </div>

            {board.excludedCheaper.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-destructive/20 bg-destructive/[0.035] px-3.5 py-2 text-xs">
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
        )
      ) : null}

      {/* 4 Core Boards */}
      <section className="mt-7">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {PATHS.map((item) => {
            const Icon = item.icon;
            return (
              <Link key={item.href} href={item.href} className="card-interactive group flex items-center gap-3.5 p-4">
                <span className={cn("flex size-9.5 shrink-0 items-center justify-center rounded-xl", item.accent)}>
                  <Icon className="size-4.5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center justify-between text-sm font-bold text-foreground">
                    <span>{item.title}</span>
                    <ArrowRightIcon className="size-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden="true" />
                  </p>
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">{item.note}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </Shell>
  );
}
