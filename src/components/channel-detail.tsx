"use client";

import Link from "next/link";
import { useParams } from "next/navigation";

import { FreshnessBadge, SampleMark } from "@/components/marks";
import { Money, useNow } from "@/components/money";
import { PageIntro, Shell } from "@/components/page-intro";
import { ReportDialog } from "@/components/report-dialog";
import { EmptyBlock, ErrorBlock, LoadingBlock } from "@/components/states";
import { useApi } from "@/components/use-api";
import { DELIVERY_LABEL, FAMILY_LABEL, SHOP_LABEL, STOCK_LABEL, WARRANTY_LABEL, formatWhen } from "@/lib/labels";
import { findChannelGroup } from "@/lib/public-catalog";
import type { ChannelGroupSummary, ChannelListing, Page } from "@/lib/types";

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
      <p className="mb-3 text-sm"><Link href="/channels" className="underline">返回卡网</Link></p>
      <PageIntro eyebrow={group ? FAMILY_LABEL[group.platform] : "卡网订阅"} title={group?.name ?? known?.name ?? "卡网商品"}>
        {group
          ? `${group.subtitle} 下面把缺货、过期和自建站也摊开，方便核对为什么它们没有成为最低价。链接是示例地址。`
          : known
            ? `${known.subtitle} 正在读取示例报价。这些数字不能当成可买价格。`
            : "没有找到这一组示例商品。"}
      </PageIntro>
      {summary.status === "loading" || listings.status === "loading" ? <LoadingBlock /> : null}
      {summary.status === "error" ? <ErrorBlock message={summary.error || "加载失败"} onRetry={summary.reload} /> : null}
      {listings.status === "error" ? <ErrorBlock message={listings.error || "加载失败"} onRetry={listings.reload} /> : null}
      {listings.status === "ready" && listings.data?.items.length === 0 ? <EmptyBlock title="这一组没有示例报价" body="换一组商品看看。" /> : null}
      {listings.data ? (
        <div className="overflow-x-auto rounded-2xl border">
          <table className="w-full min-w-[760px] text-left text-sm">
            <caption className="sr-only">{group?.name ?? "渠道"}报价</caption>
            <thead className="bg-muted/60 text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">商品</th>
                <th className="px-3 py-2 font-medium">价格</th>
                <th className="px-3 py-2 font-medium">库存</th>
                <th className="px-3 py-2 font-medium">交付 / 质保</th>
                <th className="px-3 py-2 font-medium">更新</th>
                <th className="px-3 py-2 font-medium">操作</th>
              </tr>
            </thead>
            <tbody>
              {listings.data.items.map((item) => (
                <tr key={item.id} className="border-t align-top">
                  <td className="px-3 py-3">
                    <p className="font-medium">{item.shopName}</p>
                    <p className="text-muted-foreground">{item.productTitle}</p>
                    <p className="mt-1 text-xs">{SHOP_LABEL[item.shopKind]} · {item.platformName}</p>
                  </td>
                  <td className="num px-3 py-3 font-semibold"><Money cny={item.priceCny} /> <SampleMark /></td>
                  <td className="px-3 py-3">{STOCK_LABEL[item.stock]}</td>
                  <td className="px-3 py-3">
                    <p>{DELIVERY_LABEL[item.deliveryType]}</p>
                    <p>{WARRANTY_LABEL[item.warrantyScope]}{item.warrantyDays ? ` · ${item.warrantyDays} 天` : ""}</p>
                    <p className="text-xs text-muted-foreground">{item.warrantyKeywords.join(" · ") || "标题里没有质保词"}</p>
                  </td>
                  <td className="px-3 py-3">
                    <FreshnessBadge freshness={item.freshness} />
                    <p className="mt-1 text-xs text-muted-foreground">{now ? formatWhen(item.updatedAt, now) : "—"}</p>
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex flex-col items-start gap-2">
                      <a className="underline" href={item.purchaseUrl} target="_blank" rel="noreferrer">示例原链接</a>
                      <ReportDialog targetType="channel_listing" targetId={item.id} title={item.productTitle} />
                      <Link className="text-xs underline" href={`/pk?ids=channel-group:${item.groupId}`}>拿这一组去 PK</Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </Shell>
  );
}
