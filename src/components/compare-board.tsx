"use client";

import Link from "next/link";

import { FreshnessBadge, SampleMark } from "@/components/marks";
import { Money } from "@/components/money";
import { useCurrency } from "@/components/providers";
import { BARRIER_LABEL, CHANNEL_LABEL, DELIVERY_LABEL, SHOP_LABEL, WARRANTY_LABEL } from "@/lib/labels";
import type { CompareBoard } from "@/lib/types";

export function CompareBoardView({ board }: { board: CompareBoard }) {
  const { fx } = useCurrency();
  const columns = [board.official, board.reliable, board.anyChannel];
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">{board.label}</h2>
          <p className="text-sm text-muted-foreground">{board.vendor} · 三列用的不是同一个口径</p>
        </div>
        <p className="text-xs text-muted-foreground">
          1 美元 = {fx?.rate ?? board.fx.rate} 人民币 · {board.fx.asOf} · {board.fx.source}
        </p>
      </div>
      <div className="grid gap-3 lg:grid-cols-3">
        {columns.map((column) => (
          <article key={column.title} className="flex flex-col rounded-2xl bg-card p-4 ring-1 ring-foreground/10">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-medium">{column.title}</h3>
              <SampleMark />
            </div>
            <p className="mt-2 text-2xl font-semibold tracking-tight">
              {column.priceCny == null ? "没有可报价" : <Money cny={column.priceCny} />}
            </p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">{column.definition}</p>
            <div className="mt-3 space-y-1 text-sm">
              {column.item && "regionName" in column.item ? (
                <>
                  <p>{column.item.regionName} · {CHANNEL_LABEL[column.item.channel]}</p>
                  <p>美国基准 <Money usd={column.item.usBaselineUsd} /></p>
                  <p>{column.item.savingsVsUs != null && column.item.savingsVsUs > 0 ? `比美国标价少 ${Math.round(column.item.savingsVsUs * 100)}%` : "没有更低的合格地区价"}</p>
                  <p className="text-muted-foreground">{column.item.barriers.map((item) => BARRIER_LABEL[item]).join(" · ") || "门槛未单列"}</p>
                  <FreshnessBadge freshness={column.item.freshness} />
                  <p><Link className="underline" href={`/official-prices/${column.item.planId}`}>看全部地区</Link></p>
                </>
              ) : null}
              {column.item && "shopName" in column.item ? (
                <>
                  <p>{column.item.shopName}</p>
                  <p className="text-muted-foreground">{column.item.productTitle}</p>
                  <p>{SHOP_LABEL[column.item.shopKind]} · {DELIVERY_LABEL[column.item.deliveryType]} · {WARRANTY_LABEL[column.item.warrantyScope]}</p>
                  <FreshnessBadge freshness={column.item.freshness} />
                  <p><Link className="underline" href={`/channels/${column.item.groupId}`}>看这一组</Link></p>
                </>
              ) : null}
              {!column.item ? <p>当前规则下没有报价可以放进这一列。</p> : null}
            </div>
          </article>
        ))}
      </div>
      {board.excludedCheaper.length ? (
        <div className="rounded-xl border border-dashed p-3 text-sm">
          <p className="font-medium">这些更低，但没有获胜</p>
          <ul className="mt-2 space-y-1 text-muted-foreground">
            {board.excludedCheaper.map((item) => (
              <li key={item.listingId}>
                <Money cny={item.priceCny} /> · {item.productTitle} · {item.reasons.join("，")}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {board.research ? <p className="text-sm text-destructive">研究模式开着：缺货和过期报价可以进入排序，不要当成可买价。</p> : null}
    </section>
  );
}
