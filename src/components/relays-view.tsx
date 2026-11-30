"use client";

import Link from "next/link";

import { FreshnessBadge, SampleMark } from "@/components/marks";
import { PageIntro, Shell } from "@/components/page-intro";
import { ErrorBlock, LoadingBlock } from "@/components/states";
import { Switch } from "@/components/ui/switch";
import { useApi } from "@/components/use-api";
import { useQueryPatch } from "@/components/use-query";
import { MODEL_FAMILY_LABEL, TIER_LABEL, UPSTREAM_LABEL, formatPercent, formatRatio } from "@/lib/labels";
import type { ModelFamily, Page, RelayQuote, RelayStationSummary } from "@/lib/types";

const FAMILIES: ModelFamily[] = ["claude", "gpt", "gemini", "grok", "domestic"];

export function RelaysView() {
  const { sp, set } = useQueryPatch();
  const family = sp.get("family") ?? "";
  const sort = sp.get("sort") ?? "tier";
  const includeStale = sp.get("includeStale") === "1";
  const view = sp.get("view") === "stations" ? "stations" : "quotes";
  const params = new URLSearchParams({ pageSize: "50", sort });
  if (family) params.set("family", family);
  if (includeStale) params.set("includeStale", "1");
  if (view === "stations") params.set("view", "stations");
  const quotes = useApi<Page<RelayQuote>>(view === "quotes" ? `/api/v1/relays?${params}` : null);
  const stations = useApi<Page<RelayStationSummary>>(view === "stations" ? `/api/v1/relays?${params}` : null);

  return (
    <Shell>
      <PageIntro eyebrow="中转 API" title="按模型分组看倍率，不看全站最低">
        综合倍率 = 充值倍率 × 模型倍率。海外模型大约表示花多少人民币买官方 1 美元用量，官方直连大约是汇率本身，示例里 1 美元 = 7.15 元，所以官方大约 7.15x。国产模型按官方人民币价折算，不要和美元倍率加在一起。缺充值倍率就写无法计算。
      </PageIntro>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Chip active={view === "quotes"} onClick={() => set({ view: null })}>按分组</Chip>
        <Chip active={view === "stations"} onClick={() => set({ view: "stations" })}>按站点</Chip>
        {FAMILIES.map((item) => (
          <Chip key={item} active={family === item} onClick={() => set({ family: family === item ? null : item })}>{MODEL_FAMILY_LABEL[item]}</Chip>
        ))}
        <label className="ml-auto flex items-center gap-2 text-sm">
          <Switch checked={includeStale} onCheckedChange={(checked) => set({ includeStale: checked ? "1" : null })} />
          包含过期
        </label>
        <label className="flex items-center gap-2 text-sm">
          排序
          <select className="h-8 rounded-lg border bg-background px-2" value={sort} aria-label="排序" onChange={(event) => set({ sort: event.target.value === "tier" ? null : event.target.value })}>
            <option value="tier">披露和稳定优先</option>
            <option value="blended">只看综合倍率</option>
            <option value="availability">可用率</option>
            <option value="disclosure">披露分</option>
          </select>
        </label>
      </div>
      {sort === "blended" ? <p className="mb-3 text-sm text-amber-800 dark:text-amber-200">现在只按综合倍率排序。样本很少、上游未披露或已经过期的低倍率会排到前面，不要直接充值。</p> : null}
      {view === "quotes" && quotes.status === "loading" ? <LoadingBlock /> : null}
      {view === "quotes" && quotes.status === "error" ? <ErrorBlock message={quotes.error || "加载失败"} onRetry={quotes.reload} /> : null}
      {view === "quotes" && quotes.data ? (
        <div className="overflow-x-auto rounded-2xl border">
          <table className="w-full min-w-[860px] text-left text-sm">
            <caption className="sr-only">中转分组报价</caption>
            <thead className="bg-muted/60 text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">分组</th>
                <th className="px-3 py-2 font-medium">综合 / 充值 / 模型</th>
                <th className="px-3 py-2 font-medium">缓存</th>
                <th className="px-3 py-2 font-medium">上游</th>
                <th className="px-3 py-2 font-medium">7 日可用率</th>
                <th className="px-3 py-2 font-medium">披露</th>
              </tr>
            </thead>
            <tbody>
              {quotes.data.items.map((quote) => (
                <tr key={quote.id} className="border-t align-top">
                  <td className="px-3 py-3">
                    <Link href={`/api-transit/${quote.relayId}?quote=${quote.id}`} className="font-medium underline">{quote.stationName}</Link>
                    <p>{quote.groupName}</p>
                    <p className="text-xs text-muted-foreground">{quote.modelName} · {MODEL_FAMILY_LABEL[quote.modelFamily]}</p>
                    <SampleMark />
                  </td>
                  <td className="num px-3 py-3">
                    <p className="font-semibold">{quote.blendedRatio == null ? "无法计算" : formatRatio(quote.blendedRatio)}</p>
                    <p className="text-xs text-muted-foreground">充值 {formatRatio(quote.topupRatio)} · 模型 {formatRatio(quote.modelRatio)}</p>
                    <p className="text-xs text-muted-foreground">{quote.ratioBasis === "official_cny" ? "相对官方人民币" : "人民币 / 官方 1 美元"}</p>
                  </td>
                  <td className="px-3 py-3 text-xs">{quote.cacheDisclosed ? `读 ${formatRatio(quote.cacheReadRatio)} · 写 ${formatRatio(quote.cacheWriteRatio)}` : "未披露"}</td>
                  <td className="px-3 py-3">{UPSTREAM_LABEL[quote.upstream]}<p className="text-xs text-muted-foreground">{TIER_LABEL[quote.tier]}</p></td>
                  <td className="px-3 py-3">{formatPercent(quote.availability7d)}<p className="text-xs text-muted-foreground">{quote.sampleSize7d == null ? "样本量未披露" : `样本 ${quote.sampleSize7d}`}{quote.sampleSize7d != null && quote.sampleSize7d < 20 ? " · 样本不足" : ""}</p></td>
                  <td className="px-3 py-3">
                    <p>{quote.disclosureScore}</p>
                    <FreshnessBadge freshness={quote.freshness} />
                    <p className="text-xs text-muted-foreground">{quote.missingFields.length ? `未披露：${quote.missingFields.join("、")}` : "关键字段都有"}</p>
                    <Link className="text-xs underline" href={`/pk?ids=relay-quote:${quote.id}`}>PK</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {view === "stations" && stations.status === "loading" ? <LoadingBlock /> : null}
      {view === "stations" && stations.status === "error" ? <ErrorBlock message={stations.error || "加载失败"} onRetry={stations.reload} /> : null}
      {view === "stations" && stations.data ? (
        <div className="grid gap-3">
          {stations.data.items.map((station) => (
            <article key={station.id} className="rounded-2xl border p-4">
              <div className="flex justify-between gap-2">
                <div>
                  <h2 className="font-semibold"><Link className="underline" href={`/api-transit/${station.id}`}>{station.name}</Link></h2>
                  <p className="text-sm text-muted-foreground">{station.software} · {TIER_LABEL[station.bestTier]} · 披露 {station.disclosureScore}</p>
                </div>
                <SampleMark />
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 text-sm md:grid-cols-5">
                {FAMILIES.map((item) => (
                  <p key={item}>{MODEL_FAMILY_LABEL[item]}：{station.familyRange[item] ? `${formatRatio(station.familyRange[item]!.min)}–${formatRatio(station.familyRange[item]!.max)}` : "未收录"}</p>
                ))}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">退款：{station.refundPolicy ?? "未披露"} · 最低充值：{station.minTopupCny == null ? "未披露" : `${station.minTopupCny} 元`}</p>
            </article>
          ))}
        </div>
      ) : null}
    </Shell>
  );
}

function Chip({ active, children, onClick }: { active: boolean; children: React.ReactNode; onClick: () => void }) {
  return <button type="button" aria-pressed={active} onClick={onClick} className={`rounded-full px-3 py-1 text-sm ${active ? "bg-primary text-primary-foreground" : "bg-muted"}`}>{children}</button>;
}
