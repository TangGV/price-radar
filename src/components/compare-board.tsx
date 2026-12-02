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

import { BarrierPills, FreshnessBadge, SampleMark, SectionNotice, WarrantyBadge } from "@/components/marks";
import { Money } from "@/components/money";
import { useCurrency } from "@/components/providers";
import { CHANNEL_LABEL, DELIVERY_LABEL, SHOP_LABEL } from "@/lib/labels";
import type { CompareBoard } from "@/lib/types";
import { cn } from "@/lib/utils";

export function CompareBoardView({ board }: { board: CompareBoard }) {
  const { fx } = useCurrency();
  const rate = fx?.rate ?? board.fx.rate;
  const usBaselineCny = board.official.item ? Math.round(board.official.item.usBaselineUsd * rate * 100) / 100 : null;

  const spreadItems = [
    { key: "any", label: "任意渠道最低", cny: board.anyChannel.priceCny, tone: "bg-amber-500" },
    { key: "official", label: "官方最低区", cny: board.official.priceCny, tone: "bg-sky-500" },
    { key: "reliable", label: "可靠代充", cny: board.reliable.priceCny, tone: "bg-primary" },
    { key: "us", label: "美国官价基准", cny: usBaselineCny, tone: "bg-muted-foreground/50" },
  ].filter((item): item is { key: string; label: string; cny: number; tone: string } => item.cny != null);

  const maxSpread = spreadItems.length ? Math.max(...spreadItems.map((i) => i.cny)) : 0;

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="text-xl font-bold tracking-tight text-foreground">{board.label}</h2>
          <span className="rounded-md border border-border/80 bg-card px-2 py-0.5 text-xs font-medium text-muted-foreground">
            {board.vendor}
          </span>
          <span className="text-xs text-muted-foreground">三列口径独立 · 不可混为一谈</span>
        </div>
        <div className="flex items-center gap-2 rounded-lg border border-border/70 bg-card/80 px-2.5 py-1 text-xs text-muted-foreground">
          <span className="num font-mono font-semibold text-foreground">1 USD = ¥{rate}</span>
          {board.fx.sample ? <SampleMark /> : null}
          <span className="text-border">|</span>
          <span>{board.fx.asOf}</span>
        </div>
      </div>

      {board.research ? (
        <SectionNotice tone="danger" title="研究模式已开启">
          缺货和过期报价当前会进入排序，仅用于核查历史/缺货样本，请勿当作可买价格。
        </SectionNotice>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Column 1: Official Lowest */}
        <article className="card-surface flex flex-col overflow-hidden border-t-[3px] border-t-sky-500/80">
          <div className="flex flex-1 flex-col p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex size-7 items-center justify-center rounded-lg bg-sky-500/12 text-sky-600 dark:text-sky-400">
                  <GlobeIcon className="size-4" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-foreground">{board.official.title}</h3>
                  <p className="text-[11px] text-muted-foreground">官方直购 · 低价区基准</p>
                </div>
              </div>
              {board.official.sample ? <SampleMark /> : null}
            </div>

            <div className="mt-4 flex flex-wrap items-baseline gap-2.5">
              <p className="num text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                {board.official.priceCny == null ? (
                  <span className="text-xl text-muted-foreground">暂无合格报价</span>
                ) : (
                  <Money cny={board.official.priceCny} usd={board.official.priceUsd} />
                )}
              </p>
              {board.official.item?.savingsVsUs != null && board.official.item.savingsVsUs > 0 ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/12 px-2 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  <TrendingDownIcon className="size-3" aria-hidden="true" />
                  比美区省 {Math.round(board.official.item.savingsVsUs * 100)}%
                </span>
              ) : null}
            </div>
            <p className="mt-1.5 text-xs leading-5 text-muted-foreground">{board.official.definition}</p>
            {board.official.unavailableReason ? <p className="mt-2 text-xs leading-5 text-muted-foreground">{board.official.unavailableReason}</p> : null}

            {board.official.item ? (
              <div className="mt-4 flex-1 space-y-3 border-t border-border/70 pt-3.5 text-sm">
                <div className="grid grid-cols-2 gap-2">
                  <div className="kpi-tile">
                    <p className="text-[11px] text-muted-foreground">地区与商店</p>
                    <p className="mt-0.5 font-semibold text-foreground">
                      {board.official.item.regionName} · {CHANNEL_LABEL[board.official.item.channel]}
                    </p>
                  </div>
                  <div className="kpi-tile">
                    <p className="text-[11px] text-muted-foreground">美国基准</p>
                    <p className="mt-0.5 font-semibold text-foreground">
                      <Money usd={board.official.item.usBaselineUsd} />
                    </p>
                  </div>
                </div>
                <div>
                  <p className="mb-1.5 text-[11px] font-medium text-muted-foreground">支付与网络门槛</p>
                  <BarrierPills barriers={board.official.item.barriers} />
                </div>
                <div className="flex items-center justify-between pt-1">
                  <FreshnessBadge freshness={board.official.item.freshness} />
                </div>
              </div>
            ) : (
              <div className="mt-4 flex-1 rounded-xl border border-dashed border-border/80 bg-muted/30 p-3.5 text-xs text-muted-foreground">
                当前规则下没有合格官方地区报价。
              </div>
            )}
          </div>

          {board.official.item ? (
            <Link
              href={`/official-prices/${board.official.item.planId}`}
              className="group flex items-center justify-between border-t border-border/70 bg-muted/30 px-5 py-3 text-xs font-semibold text-foreground transition-colors hover:bg-sky-500/8 hover:text-sky-700 dark:hover:text-sky-300"
            >
              <span>查看全部地区标价与门槛</span>
              <ArrowRightIcon className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
          ) : null}
        </article>

        {/* Column 2: Reliable Channel (Visual Focal Highlight) */}
        <article className="relative flex flex-col overflow-hidden rounded-2xl border-2 border-primary/50 bg-card shadow-[0_12px_32px_-16px_color-mix(in_oklch,var(--primary)_40%,transparent)] transition-all duration-200 dark:border-primary/55">
          <div className="h-1 w-full bg-gradient-to-r from-primary via-emerald-400 to-teal-500" aria-hidden="true" />
          <div className="flex flex-1 flex-col p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex size-7 items-center justify-center rounded-lg bg-primary/14 text-primary">
                  <ShieldCheckIcon className="size-4" aria-hidden="true" />
                </span>
                <div>
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-sm font-bold text-foreground">{board.reliable.title}</h3>
                    <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-primary-foreground">
                      主参照
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">平台店 · 代充/CDK · 明确质保</p>
                </div>
              </div>
              {board.reliable.sample ? <SampleMark /> : null}
            </div>

            <div className="mt-4 flex flex-wrap items-baseline gap-2.5">
              <p className="num text-3xl font-bold tracking-tight text-primary sm:text-4xl">
                {board.reliable.priceCny == null ? (
                  <span className="text-xl text-muted-foreground">暂无合格报价</span>
                ) : (
                  <Money cny={board.reliable.priceCny} />
                )}
              </p>
              {board.reliable.priceCny != null && usBaselineCny != null ? (
                <PriceDiffBadge priceCny={board.reliable.priceCny} baselineCny={usBaselineCny} label="美区" />
              ) : null}
            </div>
            <p className="mt-1.5 text-xs leading-5 text-muted-foreground">{board.reliable.definition}</p>

            {board.reliable.item ? (
              <div className="mt-4 flex-1 space-y-3 border-t border-border/70 pt-3.5 text-sm">
                <div className="kpi-tile border-primary/20 bg-primary/[0.04]">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-foreground">{board.reliable.item.shopName}</p>
                    <span className="rounded bg-background px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                      {SHOP_LABEL[board.reliable.item.shopKind]}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted-foreground">
                    {board.reliable.item.productTitle}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center rounded-full border border-primary/25 bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
                    {DELIVERY_LABEL[board.reliable.item.deliveryType]}
                  </span>
                  <WarrantyBadge scope={board.reliable.item.warrantyScope} />
                  <FreshnessBadge freshness={board.reliable.item.freshness} />
                </div>
              </div>
            ) : (
              <div className="mt-4 flex-1 rounded-xl border border-dashed border-border/80 bg-muted/30 p-3.5 text-xs leading-5 text-muted-foreground">
                当前规则下没有同时满足「平台店 + 有货未过期 + 代充/CDK + 明确质保」的报价。
              </div>
            )}
          </div>

          {board.reliable.item ? (
            <Link
              href={`/channels/${board.reliable.item.groupId}`}
              className="group flex items-center justify-between border-t border-primary/20 bg-primary/8 px-5 py-3 text-xs font-semibold text-primary transition-colors hover:bg-primary/14"
            >
              <span>查看这一组全部报价</span>
              <ArrowRightIcon className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
          ) : null}
        </article>

        {/* Column 3: Any Channel Lowest (Risk-Aware) */}
        <article className="card-surface flex flex-col overflow-hidden border-t-[3px] border-t-amber-500/80">
          <div className="flex flex-1 flex-col p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex size-7 items-center justify-center rounded-lg bg-amber-500/12 text-amber-600 dark:text-amber-400">
                  <ZapIcon className="size-4" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-foreground">{board.anyChannel.title}</h3>
                  <p className="text-[11px] text-amber-800 dark:text-amber-300">含成品号 / 弱质保 · 注意风险</p>
                </div>
              </div>
              {board.anyChannel.sample ? <SampleMark /> : null}
            </div>

            <div className="mt-4 flex flex-wrap items-baseline gap-2.5">
              <p className="num text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                {board.anyChannel.priceCny == null ? (
                  <span className="text-xl text-muted-foreground">暂无有货报价</span>
                ) : (
                  <Money cny={board.anyChannel.priceCny} />
                )}
              </p>
              {board.anyChannel.item?.deliveryType === "finished_account" ? (
                <span className="rounded-full border border-amber-500/35 bg-amber-500/12 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                  成品号风险高
                </span>
              ) : null}
            </div>
            <p className="mt-1.5 text-xs leading-5 text-muted-foreground">{board.anyChannel.definition}</p>

            {board.anyChannel.item ? (
              <div className="mt-4 flex-1 space-y-3 border-t border-border/70 pt-3.5 text-sm">
                <div className="kpi-tile">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-foreground">{board.anyChannel.item.shopName}</p>
                    <span className="rounded bg-background px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                      {SHOP_LABEL[board.anyChannel.item.shopKind]}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted-foreground">
                    {board.anyChannel.item.productTitle}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center rounded-full border border-amber-500/35 bg-amber-500/12 px-2.5 py-0.5 text-xs font-semibold text-amber-900 dark:text-amber-200">
                    {DELIVERY_LABEL[board.anyChannel.item.deliveryType]}
                  </span>
                  <WarrantyBadge scope={board.anyChannel.item.warrantyScope} />
                  <FreshnessBadge freshness={board.anyChannel.item.freshness} />
                </div>
              </div>
            ) : (
              <div className="mt-4 flex-1 rounded-xl border border-dashed border-border/80 bg-muted/30 p-3.5 text-xs leading-5 text-muted-foreground">
                当前规则下没有有货且未过期的任意渠道报价。
              </div>
            )}
          </div>

          {board.anyChannel.item ? (
            <Link
              href={`/channels/${board.anyChannel.item.groupId}`}
              className="group flex items-center justify-between border-t border-border/70 bg-muted/30 px-5 py-3 text-xs font-semibold text-foreground transition-colors hover:bg-amber-500/10 hover:text-amber-900 dark:hover:text-amber-200"
            >
              <span>核对这一组风险与报价</span>
              <ArrowRightIcon className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
          ) : null}
        </article>
      </div>

      {/* Visual Price Spread Anchor Strip */}
      {spreadItems.length >= 2 && maxSpread > 0 ? (
        <div className="card-surface p-4">
          <div className="mb-2.5 flex items-center justify-between text-xs">
            <span className="font-semibold text-foreground">价格梯度一眼看清</span>
            <span className="text-muted-foreground">低价往往对应更高门槛或更弱质保</span>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {spreadItems.map((item) => {
              const pct = Math.max(12, Math.round((item.cny / maxSpread) * 100));
              return (
                <div key={item.key} className="space-y-1.5">
                  <div className="flex items-baseline justify-between text-xs">
                    <span className="text-muted-foreground">{item.label}</span>
                    <span className="num font-semibold text-foreground">
                      <Money cny={item.cny} />
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div className={cn("h-full rounded-full transition-all duration-300", item.tone)} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Excluded Cheaper Traps */}
      {board.excludedCheaper.length > 0 ? (
        <div className="rounded-2xl border border-destructive/25 bg-destructive/[0.04] p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <ShieldAlertIcon className="size-4 text-destructive" aria-hidden="true" />
            <span>这些价格更低，但已被规则拦截（未获胜）</span>
          </div>
          <ul className="mt-2.5 grid gap-2 sm:grid-cols-2">
            {board.excludedCheaper.map((item) => (
              <li
                key={item.listingId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/70 bg-card/90 px-3 py-2 text-xs"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span className="num font-semibold text-muted-foreground line-through">
                    <Money cny={item.priceCny} />
                  </span>
                  <span className="truncate text-foreground">{item.productTitle}</span>
                </div>
                <div className="flex shrink-0 flex-wrap gap-1">
                  {item.reasons.map((reason) => (
                    <span
                      key={reason}
                      className="rounded-md bg-destructive/12 px-1.5 py-0.5 text-[11px] font-semibold text-destructive"
                    >
                      {reason}
                    </span>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

function PriceDiffBadge({ priceCny, baselineCny, label }: { priceCny: number; baselineCny: number; label: string }) {
  const diff = Math.round((priceCny - baselineCny) * 100) / 100;
  if (Math.abs(diff) < 0.5) {
    return (
      <span className="rounded-full border border-border bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
        约等于{label}价
      </span>
    );
  }
  const cheaper = diff < 0;
  return (
    <span
      className={cn(
        "num inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold",
        cheaper
          ? "border-emerald-500/30 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
          : "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300",
      )}
    >
      {cheaper ? `比${label}省 ` : `比${label}多 `}
      <Money cny={Math.abs(diff)} />
    </span>
  );
}
