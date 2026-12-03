"use client";

import { ArrowLeftIcon, ExternalLinkIcon, ShieldCheckIcon, SparklesIcon } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";

import { DataMark, FreshnessBadge, StockBadge, WarrantyBadge } from "@/components/marks";
import { Money, useNow } from "@/components/money";
import { PageIntro, Shell } from "@/components/page-intro";
import { ReportDialog } from "@/components/report-dialog";
import { EmptyBlock, ErrorBlock, LoadingBlock } from "@/components/states";
import { useApi } from "@/components/use-api";
import { DELIVERY_LABEL, FAMILY_LABEL, SHOP_LABEL, formatWhen } from "@/lib/labels";
import { findChannelGroup } from "@/lib/public-catalog";
import type { ChannelGroupSummary, ChannelListing, Page } from "@/lib/types";
import { cn } from "@/lib/utils";

export function ChannelDetail() {
  const params = useParams<{ groupId: string }>();
  const groupId = params.groupId;
  const now = useNow();
  const summary = useApi<Page<ChannelGroupSummary>>(groupId ? `/api/v1/channels?groupId=${groupId}&pageSize=5` : null);
  const listings = useApi<Page<ChannelListing>>(
    groupId ? `/api/v1/channels?view=listings&groupId=${groupId}&includeOos=1&includeStale=1&shopKind=platform,self_hosted&pageSize=100` : null,
  );
  const group = summary.data?.items[0];
  const known = groupId ? findChannelGroup(groupId) : null;

  return (
    <Shell>
      <div className="mb-2.5">
        <Link
          href="/channels"
          className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-primary"
        >
          <ArrowLeftIcon className="size-3.5" aria-hidden="true" />
          <span>卡网订阅</span>
        </Link>
      </div>

      <PageIntro
        eyebrow={group ? FAMILY_LABEL[group.platform] : undefined}
        title={group?.name ?? known?.name ?? "卡网商品"}
      >
        {group ? group.subtitle : known ? known.subtitle : undefined}
      </PageIntro>

      {/* Compact Summary Strip */}
      {group ? (
        <div className="mb-4 grid gap-3 sm:grid-cols-3">
          <div className="card-surface px-4 py-3">
            <p className="text-xs text-muted-foreground">有货最低</p>
            <div className="mt-1 flex items-baseline justify-between gap-2">
              <span className="num text-2xl font-bold text-foreground">
                {group.lowest ? <Money cny={group.lowest.priceCny} /> : "暂无"}
              </span>
              {group.lowest ? <span className="truncate text-xs text-muted-foreground">{group.lowest.shopName}</span> : null}
            </div>
          </div>
          <div className="card-surface border-primary/30 bg-primary/[0.03] px-4 py-3">
            <p className="flex items-center gap-1 text-xs font-medium text-primary">
              <ShieldCheckIcon className="size-3.5" aria-hidden="true" />
              质保最低
            </p>
            <div className="mt-1 flex items-baseline justify-between gap-2">
              <span className="num text-2xl font-bold text-primary">
                {group.warrantyLowest ? <Money cny={group.warrantyLowest.priceCny} /> : "—"}
              </span>
              {group.warrantyLowest ? <span className="truncate text-xs text-muted-foreground">{group.warrantyLowest.shopName}</span> : null}
            </div>
          </div>
          <div className="card-surface px-4 py-3">
            <p className="text-xs text-muted-foreground">在售分布</p>
            <p className="mt-1 text-lg font-bold text-foreground">
              <span className="text-emerald-700 dark:text-emerald-300">有货 {group.inStockCount}</span>
              <span className="mx-1.5 text-sm font-normal text-muted-foreground">/</span>
              <span className="text-sm font-medium text-muted-foreground">共 {group.listingCount} 条</span>
            </p>
          </div>
        </div>
      ) : null}

      {summary.status === "loading" || listings.status === "loading" ? <LoadingBlock /> : null}
      {summary.status === "error" ? <ErrorBlock message={summary.error || "加载失败"} onRetry={summary.reload} /> : null}
      {listings.status === "error" ? <ErrorBlock message={listings.error || "加载失败"} onRetry={listings.reload} /> : null}
      {listings.status === "ready" && listings.data?.items.length === 0 ? (
        <EmptyBlock title="暂无报价" body="该分组当前没有可展示的报价。" />
      ) : null}

      {listings.data && listings.data.items.length > 0 ? (
        <div className="card-surface overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-sm">
            <caption className="sr-only">{group?.name ?? "渠道"}报价</caption>
            <thead className="border-b border-border/80 bg-muted/45 text-xs font-semibold text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5">店铺与商品</th>
                <th className="px-4 py-2.5">价格</th>
                <th className="px-4 py-2.5">库存</th>
                <th className="px-4 py-2.5">交付 / 质保</th>
                <th className="px-4 py-2.5">更新</th>
                <th className="px-4 py-2.5 text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {listings.data.items.map((item) => {
                const isLowest = group?.lowest?.listingId === item.id;
                const isWarrantyLowest = group?.warrantyLowest?.listingId === item.id;
                const excluded = item.stock !== "in_stock" || item.freshness === "stale" || item.shopKind === "self_hosted";
                return (
                  <tr
                    key={item.id}
                    className={cn(
                      "align-top transition-colors hover:bg-muted/30",
                      isWarrantyLowest && "bg-primary/[0.03]",
                      excluded && "opacity-70",
                    )}
                  >
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-foreground">{item.shopName}</span>
                        <span
                          className={cn(
                            "rounded px-1.5 py-0.5 text-[10px] font-medium",
                            item.shopKind === "self_hosted"
                              ? "border border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300"
                              : "bg-muted text-muted-foreground",
                          )}
                        >
                          {SHOP_LABEL[item.shopKind]}
                        </span>
                        {isWarrantyLowest ? (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-primary-foreground">
                            <SparklesIcon className="size-2.5" aria-hidden="true" />
                            质保最低
                          </span>
                        ) : isLowest ? (
                          <span className="inline-flex items-center rounded-full border border-emerald-500/30 bg-emerald-500/12 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                            有货最低
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted-foreground">{item.productTitle}</p>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={cn(
                            "num text-lg font-bold",
                            excluded ? "text-muted-foreground line-through" : isWarrantyLowest ? "text-primary" : "text-foreground",
                          )}
                        >
                          <Money cny={item.priceCny} />
                        </span>
                        <DataMark sample={item.sample} provenance={item.provenance} />
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <StockBadge stock={item.stock} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] font-medium text-foreground">
                          {DELIVERY_LABEL[item.deliveryType]}
                        </span>
                        <WarrantyBadge scope={item.warrantyScope} days={item.warrantyDays} />
                      </div>
                      {item.warrantyKeywords.length > 0 ? (
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          {item.warrantyKeywords.join(" · ")}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <FreshnessBadge freshness={item.freshness} compact />
                      <p className="mt-1 text-[11px] text-muted-foreground">{now ? formatWhen(item.updatedAt, now) : "—"}</p>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-2">
                        <a
                          className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                          href={item.purchaseUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <span>{item.sample ? "示例" : "原站"}</span>
                          <ExternalLinkIcon className="size-3" aria-hidden="true" />
                        </a>
                        <ReportDialog targetType="channel_listing" targetId={item.id} title={item.productTitle} />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}
    </Shell>
  );
}
