"use client";

import {
  ArrowRightIcon,
  GlobeIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  TrendingDownIcon,
  ZapIcon,
} from "lucide-react";
import Link from "next/link";

import { BarrierPills, FreshnessBadge, InfoTip, SampleMark, SectionNotice, WarrantyBadge } from "@/components/marks";
import { Money } from "@/components/money";
import { useCurrency } from "@/components/providers";
import { CHANNEL_LABEL, DELIVERY_LABEL, SHOP_LABEL } from "@/lib/labels";
import type { CompareBoard } from "@/lib/types";
import { cn } from "@/lib/utils";

export function CompareBoardView({ board, hideTitle = false }: { board: CompareBoard; hideTitle?: boolean }) {
  const { fx } = useCurrency();
  const rate = fx?.rate ?? board.fx.rate;
  const usBaselineCny = board.official.item ? Math.round(board.official.item.usBaselineUsd * rate * 100) / 100 : null;
  const hasOfficial = board.official.item != null;
  const hasReliable = board.reliable.item != null;
  const hasAny = board.anyChannel.item != null;

  return (
    <section className="space-y-3.5">
      {!hideTitle ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold tracking-tight text-foreground">{board.label}</h2>
            <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
              {board.vendor}
            </span>
          </div>
          <div
            className="flex items-center gap-1.5 text-xs text-muted-foreground"
            title={`汇率参考日期 ${board.fx.asOf}`}
          >
            <span className="num font-mono font-medium text-foreground">$1 = ¥{rate}</span>
            {board.fx.sample ? <SampleMark /> : null}
          </div>
        </div>
      ) : null}

      {board.research ? (
        <SectionNotice tone="danger" title="研究模式">
          当前包含缺货与过期样本，仅供核查。
        </SectionNotice>
      ) : null}

      <div className="grid gap-3.5 lg:grid-cols-3">
        {/* Column 1: Official Lowest */}
        <article
          className={cn(
            "flex flex-col overflow-hidden rounded-2xl transition-all duration-150",
            hasOfficial
              ? "card-surface border-t-[3px] border-t-sky-500/80"
              : "border border-dashed border-border/80 bg-muted/20",
          )}
        >
          <div className="flex flex-1 flex-col p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <GlobeIcon className={cn("size-4", hasOfficial ? "text-sky-600 dark:text-sky-400" : "text-muted-foreground")} aria-hidden="true" />
                <h3 className={cn("text-sm font-bold", hasOfficial ? "text-foreground" : "text-muted-foreground")}>官方最低区</h3>
                <InfoTip text={board.official.definition} label="官方最低区规则" />
              </div>
              {board.official.sample ? <SampleMark /> : null}
            </div>

            {board.official.item ? (
              <>
                <div className="mt-3.5 flex flex-wrap items-baseline gap-2">
                  <p className="num text-3xl font-bold tracking-tight text-foreground">
                    <Money cny={board.official.priceCny} usd={board.official.priceUsd} />
                  </p>
                  {board.official.item.savingsVsUs != null && board.official.item.savingsVsUs > 0 ? (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/12 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                      <TrendingDownIcon className="size-3" aria-hidden="true" />
                      省 {Math.round(board.official.item.savingsVsUs * 100)}%
                    </span>
                  ) : null}
                </div>

                <div className="mt-3.5 flex-1 space-y-2.5 border-t border-border/60 pt-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-foreground">
                      {board.official.item.regionName} · {CHANNEL_LABEL[board.official.item.channel]}
                    </span>
                    <span className="text-muted-foreground">
                      美区 <Money usd={board.official.item.usBaselineUsd} className="font-medium text-foreground" />
                    </span>
                  </div>
                  <BarrierPills barriers={board.official.item.barriers} />
                </div>
              </>
            ) : (
              <div className="mt-5 flex-1">
                <p className="text-base font-semibold text-muted-foreground">暂未收录</p>
                <p className="mt-1 text-xs text-muted-foreground/80">待接入合格官方地区价源</p>
              </div>
            )}
          </div>

          {board.official.item ? (
            <div className="flex items-center justify-between border-t border-border/60 bg-muted/25 px-4 py-2.5 text-xs sm:px-5">
              <FreshnessBadge freshness={board.official.item.freshness} compact />
              <Link
                href={`/official-prices/${board.official.item.planId}`}
                className="group inline-flex items-center gap-1 font-semibold text-foreground hover:text-primary"
              >
                <span>各地区价</span>
                <ArrowRightIcon className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
            </div>
          ) : null}
        </article>

        {/* Column 2: Reliable Channel (Focal Highlight when populated) */}
        <article
          className={cn(
            "relative flex flex-col overflow-hidden rounded-2xl transition-all duration-150",
            hasReliable
              ? "border-2 border-primary/50 bg-card shadow-[0_10px_28px_-14px_color-mix(in_oklch,var(--primary)_36%,transparent)] dark:border-primary/55"
              : "border border-dashed border-border/80 bg-muted/20",
          )}
        >
          {hasReliable ? (
            <div className="h-1 w-full bg-gradient-to-r from-primary via-indigo-400 to-violet-400" aria-hidden="true" />
          ) : null}
          <div className="flex flex-1 flex-col p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <ShieldCheckIcon className={cn("size-4", hasReliable ? "text-primary" : "text-muted-foreground")} aria-hidden="true" />
                <h3 className={cn("text-sm font-bold", hasReliable ? "text-foreground" : "text-muted-foreground")}>可靠代充</h3>
                {hasReliable ? (
                  <span className="rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground">
                    主参照
                  </span>
                ) : null}
                <InfoTip text={board.reliable.definition} label="可靠代充规则" />
              </div>
              {board.reliable.sample ? <SampleMark /> : null}
            </div>

            {board.reliable.item ? (
              <>
                <div className="mt-3.5 flex flex-wrap items-baseline gap-2">
                  <p className="num text-3xl font-bold tracking-tight text-primary">
                    <Money cny={board.reliable.priceCny} />
                  </p>
                  {board.reliable.priceCny != null && usBaselineCny != null ? (
                    <PriceDiffBadge priceCny={board.reliable.priceCny} baselineCny={usBaselineCny} label="美区" />
                  ) : null}
                </div>

                <div className="mt-3.5 flex-1 space-y-2 border-t border-border/60 pt-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-semibold text-foreground">{board.reliable.item.shopName}</span>
                    <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                      {SHOP_LABEL[board.reliable.item.shopKind]}
                    </span>
                  </div>
                  <p className="line-clamp-1 text-muted-foreground" title={board.reliable.item.productTitle}>
                    {board.reliable.item.productTitle}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    <span className="inline-flex items-center rounded-full border border-primary/25 bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                      {DELIVERY_LABEL[board.reliable.item.deliveryType]}
                    </span>
                    <WarrantyBadge scope={board.reliable.item.warrantyScope} />
                  </div>
                </div>
              </>
            ) : (
              <div className="mt-5 flex-1">
                <p className="text-base font-semibold text-muted-foreground">暂无合格价</p>
                <p className="mt-1 text-xs text-muted-foreground/80">需同时满足平台店、代充/CDK 与明确质保</p>
              </div>
            )}
          </div>

          {board.reliable.item ? (
            <div className="flex items-center justify-between border-t border-primary/20 bg-primary/[0.06] px-4 py-2.5 text-xs sm:px-5">
              <FreshnessBadge freshness={board.reliable.item.freshness} compact />
              <Link
                href={`/channels/${board.reliable.item.groupId}`}
                className="group inline-flex items-center gap-1 font-semibold text-primary hover:underline"
              >
                <span>全部报价</span>
                <ArrowRightIcon className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
            </div>
          ) : null}
        </article>

        {/* Column 3: Any Channel Lowest */}
        <article
          className={cn(
            "flex flex-col overflow-hidden rounded-2xl transition-all duration-150",
            hasAny
              ? !hasOfficial && !hasReliable
                ? "border-2 border-primary/45 bg-card shadow-[0_10px_28px_-14px_color-mix(in_oklch,var(--primary)_32%,transparent)]"
                : "card-surface border-t-[3px] border-t-violet-500/75"
              : "border border-dashed border-border/80 bg-muted/20",
          )}
        >
          <div className="flex flex-1 flex-col p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <ZapIcon className={cn("size-4", hasAny ? "text-violet-600 dark:text-violet-400" : "text-muted-foreground")} aria-hidden="true" />
                <h3 className={cn("text-sm font-bold", hasAny ? "text-foreground" : "text-muted-foreground")}>全网最低</h3>
                <InfoTip text={board.anyChannel.definition} label="全网最低规则" />
              </div>
              {board.anyChannel.sample ? <SampleMark /> : null}
            </div>

            {board.anyChannel.item ? (
              <>
                <div className="mt-3.5 flex flex-wrap items-baseline gap-2">
                  <p className="num text-3xl font-bold tracking-tight text-foreground">
                    <Money cny={board.anyChannel.priceCny} />
                  </p>
                  {board.anyChannel.item.deliveryType === "finished_account" ? (
                    <span className="rounded-full border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                      成品号
                    </span>
                  ) : null}
                </div>

                <div className="mt-3.5 flex-1 space-y-2 border-t border-border/60 pt-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-semibold text-foreground">{board.anyChannel.item.shopName}</span>
                    <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                      {SHOP_LABEL[board.anyChannel.item.shopKind]}
                    </span>
                  </div>
                  <p className="line-clamp-1 text-muted-foreground" title={board.anyChannel.item.productTitle}>
                    {board.anyChannel.item.productTitle}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    <span className="inline-flex items-center rounded-full border border-primary/20 bg-primary/8 px-2 py-0.5 text-[11px] font-semibold text-primary">
                      {DELIVERY_LABEL[board.anyChannel.item.deliveryType]}
                    </span>
                    <WarrantyBadge scope={board.anyChannel.item.warrantyScope} />
                  </div>
                </div>
              </>
            ) : (
              <div className="mt-5 flex-1">
                <p className="text-base font-semibold text-muted-foreground">暂无有货</p>
                <p className="mt-1 text-xs text-muted-foreground/80">当前无在售且未过期报价</p>
              </div>
            )}
          </div>

          {board.anyChannel.item ? (
            <div className="flex items-center justify-between border-t border-border/60 bg-muted/25 px-4 py-2.5 text-xs sm:px-5">
              <FreshnessBadge freshness={board.anyChannel.item.freshness} compact />
              <Link
                href={`/channels/${board.anyChannel.item.groupId}`}
                className="group inline-flex items-center gap-1 font-semibold text-foreground hover:text-primary"
              >
                <span>全部报价</span>
                <ArrowRightIcon className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
            </div>
          ) : null}
        </article>
      </div>

      {/* Slim Excluded Cheaper Strip */}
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
    </section>
  );
}

function PriceDiffBadge({ priceCny, baselineCny, label }: { priceCny: number; baselineCny: number; label: string }) {
  const diff = Math.round((priceCny - baselineCny) * 100) / 100;
  if (Math.abs(diff) < 0.5) {
    return (
      <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
        约等于{label}
      </span>
    );
  }
  const cheaper = diff < 0;
  return (
    <span
      className={cn(
        "num inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold",
        cheaper
          ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
          : "bg-amber-500/12 text-amber-800 dark:text-amber-300",
      )}
    >
      {cheaper ? `省 ` : `贵 `}
      <Money cny={Math.abs(diff)} />
    </span>
  );
}
