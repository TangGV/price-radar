"use client";

import { ArrowLeftIcon, ExternalLinkIcon, ScaleIcon, ShieldCheckIcon, SparklesIcon } from "lucide-react";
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

export function ChannelDetail({ initialSummary, initialListings }: { initialSummary?: Page<ChannelGroupSummary> | null; initialListings?: Page<ChannelListing> | null } = {}) {
  const params = useParams<{ groupId: string }>();
  const groupId = params.groupId;
  const now = useNow();
  const summary = useApi<Page<ChannelGroupSummary>>(groupId ? `/api/v1/channels?groupId=${groupId}&pageSize=5` : null, initialSummary ?? null);
  const listings = useApi<Page<ChannelListing>>(
    groupId ? `/api/v1/channels?view=listings&groupId=${groupId}&includeOos=1&includeStale=1&shopKind=platform,self_hosted&pageSize=100` : null,
    initialListings ?? null,
  );
  const group = summary.data?.items[0];
  const known = groupId ? findChannelGroup(groupId) : null;

  return (
    <Shell>
      <div className="mb-3">
        <Link
          href="/channels"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:text-primary"
        >
          <ArrowLeftIcon className="size-3.5" aria-hidden="true" />
          <span>返回卡网订阅</span>
        </Link>
      </div>

      <PageIntro
        eyebrow={group ? `${FAMILY_LABEL[group.platform]} · 卡网明细` : "卡网订阅"}
        title={group?.name ?? known?.name ?? "卡网商品"}
        aside={
          group ? (
            <Link
              href={`/pk?ids=channel-group:${group.id}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-primary/30 bg-primary/8 px-3.5 py-2 text-xs font-semibold text-primary transition-colors hover:bg-primary hover:text-primary-foreground"
            >
              <ScaleIcon className="size-3.5" aria-hidden="true" />
              <span>拿这一组去 PK</span>
            </Link>
          ) : null
        }
      >
        {group
          ? `${group.subtitle} 下表摊开全部渠道（含缺货、过期与自建站），方便直观核对为什么部分更低价被默认规则排除。`
          : summary.status === "loading"
            ? "正在读取这一组报价。"
            : known
              ? `${known.subtitle} 正在读取示例报价。`
              : "没有找到这一组。"}
      </PageIntro>

      {/* Group Summary KPI Bar */}
      {group ? (
        <div className="mb-5 grid gap-3 sm:grid-cols-3">
          <div className="card-surface p-4">
            <p className="text-xs font-medium text-muted-foreground">默认规则 · 有货最低价</p>
            <p className="num mt-1 text-2xl font-bold text-foreground">
              {group.lowest ? <Money cny={group.lowest.priceCny} /> : "暂无"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {group.lowest ? group.lowest.shopName : "无平台在售新鲜价"}
            </p>
          </div>
          <div className="card-surface border-primary/30 bg-primary/[0.03] p-4">
            <p className="flex items-center gap-1 text-xs font-semibold text-primary">
              <ShieldCheckIcon className="size-3.5" aria-hidden="true" />
              质保最低价（掉订阅 / 封号）
            </p>
            <p className="num mt-1 text-2xl font-bold text-primary">
              {group.warrantyLowest ? <Money cny={group.warrantyLowest.priceCny} /> : "未披露"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {group.warrantyLowest ? group.warrantyLowest.shopName : "暂无符合质保条件的报价"}
            </p>
          </div>
          <div className="card-surface p-4">
            <p className="text-xs font-medium text-muted-foreground">报价池分布</p>
            <p className="mt-1 text-lg font-bold text-foreground">
              共 {group.listingCount} 条 · <span className="text-emerald-700 dark:text-emerald-300">有货 {group.inStockCount}</span>
            </p>
            <p className="mt-1 text-xs text-muted-foreground">缺货 {group.outOfStockCount} 条 · 含自建站与过期样本</p>
          </div>
        </div>
      ) : null}

      {summary.status === "loading" || listings.status === "loading" ? <LoadingBlock /> : null}
      {summary.status === "error" ? <ErrorBlock message={summary.error || "加载失败"} onRetry={summary.reload} /> : null}
      {listings.status === "error" ? <ErrorBlock message={listings.error || "加载失败"} onRetry={listings.reload} /> : null}
      {listings.status === "ready" && listings.data?.items.length === 0 ? (
        <EmptyBlock title="这一组没有报价" body="换一组商品看看。" />
      ) : null}

      {listings.data && listings.data.items.length > 0 ? (
        <div className="card-surface overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <caption className="sr-only">{group?.name ?? "渠道"}报价</caption>
            <thead className="border-b border-border/80 bg-muted/50 text-xs font-semibold text-muted-foreground">
              <tr>
                <th className="px-4 py-3">店铺与商品标题</th>
                <th className="px-4 py-3">价格</th>
                <th className="px-4 py-3">库存</th>
                <th className="px-4 py-3">交付 / 质保</th>
                <th className="px-4 py-3">新鲜度</th>
                <th className="px-4 py-3 text-right">核验操作</th>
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
                      "align-top transition-colors hover:bg-muted/35",
                      isWarrantyLowest && "bg-primary/[0.035]",
                      excluded && "opacity-75",
                    )}
                  >
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-foreground">{item.shopName}</span>
                        <span
                          className={cn(
                            "rounded px-1.5 py-0.5 text-[11px] font-medium",
                            item.shopKind === "self_hosted"
                              ? "border border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300"
                              : "bg-muted text-muted-foreground",
                          )}
                        >
                          {SHOP_LABEL[item.shopKind]} · {item.platformName}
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
                      <p className="mt-1 text-xs leading-5 text-muted-foreground">{item.productTitle}</p>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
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
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <StockBadge stock={item.stock} />
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-foreground">
                          {DELIVERY_LABEL[item.deliveryType]}
                        </span>
                        <WarrantyBadge scope={item.warrantyScope} days={item.warrantyDays} />
                      </div>
                      <p className="mt-1.5 text-[11px] text-muted-foreground">
                        {item.warrantyKeywords.length ? `关键词：${item.warrantyKeywords.join(" · ")}` : "标题未写质保词"}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <FreshnessBadge freshness={item.freshness} compact />
                      <p className="mt-1 text-xs text-muted-foreground">{now ? formatWhen(item.updatedAt, now) : "—"}</p>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="flex flex-col items-end gap-2">
                        <a
                          className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                          href={item.purchaseUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <span>{item.sample ? "示例原链接" : "回源查看"}</span>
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
