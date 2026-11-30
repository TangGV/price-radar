"use client";

import Link from "next/link";

import { FreshnessBadge, SampleMark } from "@/components/marks";
import { Money, useNow } from "@/components/money";
import { PageIntro, Shell } from "@/components/page-intro";
import { ErrorBlock, LoadingBlock } from "@/components/states";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useApi } from "@/components/use-api";
import { useQueryPatch } from "@/components/use-query";
import { MODEL_FAMILY_LABEL, formatWhen } from "@/lib/labels";
import type { CodingPlan, ModelFamily, OfficialModel, Page } from "@/lib/types";

const FAMILIES: ModelFamily[] = ["claude", "gpt", "gemini", "grok", "domestic"];

export function OfficialApiView() {
  const { sp, set } = useQueryPatch();
  const now = useNow();
  const tab = sp.get("tab") === "plans" ? "plans" : "models";
  const family = sp.get("family") ?? "";
  const modelParams = new URLSearchParams({ pageSize: "50" });
  if (family) modelParams.set("family", family);
  const models = useApi<Page<OfficialModel>>(tab === "models" ? `/api/v1/official-api?${modelParams}` : null);
  const plans = useApi<Page<CodingPlan>>(tab === "plans" ? "/api/v1/official-api?view=plans&pageSize=50" : null);

  return (
    <Shell>
      <PageIntro eyebrow="官方 API" title="Token 价和订阅额度是两套账">
        标准模型按每百万 token 的输入、输出、缓存读取和缓存写入报价。下面的订阅和 Coding Plan 是月费加额度窗口。买了网页会员，不等于账户里有 API token。
      </PageIntro>
      <Tabs value={tab} onValueChange={(value) => set({ tab: value === "models" ? null : "plans" })}>
        <TabsList>
          <TabsTrigger value="models">标准模型</TabsTrigger>
          <TabsTrigger value="plans">订阅 / Coding Plan</TabsTrigger>
        </TabsList>
        <TabsContent value="models" className="mt-4">
          <div className="mb-3 flex flex-wrap gap-2">
            <Chip active={!family} onClick={() => set({ family: null }, true)}>全部</Chip>
            {FAMILIES.map((item) => (
              <Chip key={item} active={family === item} onClick={() => set({ family: family === item ? null : item }, true)}>{MODEL_FAMILY_LABEL[item]}</Chip>
            ))}
          </div>
          {models.status === "loading" ? <LoadingBlock /> : null}
          {models.status === "error" ? <ErrorBlock message={models.error || "加载失败"} onRetry={models.reload} /> : null}
          <div className="grid gap-3">
            {models.data?.items.map((model) => (
              <article key={model.id} id={model.id} className="rounded-2xl border p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs text-muted-foreground">{model.vendor} · {MODEL_FAMILY_LABEL[model.family]}</p>
                    <h2 className="font-semibold">{model.model}</h2>
                  </div>
                  <SampleMark />
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-3 text-sm md:grid-cols-4">
                  <Rate label="输入" rate={model.inputPerMTok} />
                  <Rate label="输出" rate={model.outputPerMTok} />
                  <Rate label="缓存读取" rate={model.cacheReadPerMTok} hidden={!model.cacheDisclosed} />
                  <Rate label="缓存写入" rate={model.cacheWritePerMTok} hidden={!model.cacheWritePerMTok} />
                </dl>
                <p className="mt-2 text-sm text-muted-foreground">{model.notes}</p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <FreshnessBadge freshness={model.freshness} />
                  <span className="text-xs text-muted-foreground">{now ? formatWhen(model.updatedAt, now) : ""}</span>
                  <Link className="text-sm underline" href={`/calculator?model=${model.id}`}>用它估算月费</Link>
                  <Link className="text-sm underline" href={`/pk?ids=official-model:${model.id}`}>PK</Link>
                </div>
              </article>
            ))}
          </div>
        </TabsContent>
        <TabsContent value="plans" className="mt-4">
          {plans.status === "loading" ? <LoadingBlock /> : null}
          {plans.status === "error" ? <ErrorBlock message={plans.error || "加载失败"} onRetry={plans.reload} /> : null}
          <div className="grid gap-3 md:grid-cols-2">
            {plans.data?.items.map((plan) => (
              <article key={plan.id} id={plan.id} className="rounded-2xl border p-4">
                <div className="flex justify-between gap-2">
                  <div>
                    <p className="text-xs text-muted-foreground">{plan.vendor} · {plan.kind === "web_subscription" ? "网页订阅" : "Coding Plan"}</p>
                    <h2 className="font-semibold">{plan.name}</h2>
                  </div>
                  <SampleMark />
                </div>
                <p className="mt-2 text-2xl font-semibold">{plan.monthlyFee ? <Money cny={plan.monthlyFee.currency === "CNY" ? plan.monthlyFee.amount : null} usd={plan.monthlyFee.currency === "USD" ? plan.monthlyFee.amount : null} /> : "月费未披露"}<span className="text-sm font-normal text-muted-foreground"> / 月</span></p>
                <ul className="mt-3 space-y-1 text-sm">
                  <li>5 小时：{plan.quotas.window5h ?? "未披露"}</li>
                  <li>每周：{plan.quotas.week ?? "未披露"}</li>
                  <li>每月：{plan.quotas.month ?? "未披露"}</li>
                </ul>
                <p className="mt-2 text-sm">覆盖：{plan.models.join("、")}</p>
                <p className="mt-2 text-sm text-amber-800 dark:text-amber-200">{plan.limits}</p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <FreshnessBadge freshness={plan.freshness} />
                  <Link className="text-sm underline" href={`/pk?ids=coding-plan:${plan.id}`}>拿去 PK</Link>
                </div>
              </article>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </Shell>
  );
}

function Rate({ label, rate, hidden }: { label: string; rate: { amount: number; currency: "CNY" | "USD" } | null; hidden?: boolean }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label} / 百万</dt>
      <dd className="font-medium">{hidden || !rate ? "未披露" : <Money cny={rate.currency === "CNY" ? rate.amount : null} usd={rate.currency === "USD" ? rate.amount : null} />}</dd>
    </div>
  );
}

function Chip({ active, children, onClick }: { active: boolean; children: React.ReactNode; onClick: () => void }) {
  return <button type="button" aria-pressed={active} onClick={onClick} className={`rounded-full px-3 py-1 text-sm ${active ? "bg-primary text-primary-foreground" : "bg-muted"}`}>{children}</button>;
}
