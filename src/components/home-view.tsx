"use client";

import Link from "next/link";

import { CompareBoardView } from "@/components/compare-board";
import { Shell } from "@/components/page-intro";
import { ErrorBlock, LoadingBlock } from "@/components/states";
import { Button } from "@/components/ui/button";
import { useApi } from "@/components/use-api";
import { useQueryPatch } from "@/components/use-query";
import { homeFaqs } from "@/lib/jsonld";
import type { CompareBoard } from "@/lib/types";

const PRODUCTS = [
  { key: "chatgpt-plus", label: "ChatGPT Plus" },
  { key: "claude-pro", label: "Claude Pro" },
  { key: "gemini-pro", label: "Gemini Pro" },
  { key: "grok-plus", label: "Grok Plus" },
];

const PATHS = [
  { href: "/channels", index: "01", title: "卡网订阅", body: "第三方卡网里的会员、成品号、CDK 和 Kiro。默认只看平台店，最低价只算有货且没过期的报价。" },
  { href: "/official-prices", index: "02", title: "官方订阅", body: "ChatGPT、Claude、Gemini、Grok 在官网、App Store 和 Google Play 的地区标价，换成人民币，并写清支付门槛。" },
  { href: "/official-api", index: "03", title: "官方 API", body: "官方 token 的输入、输出和缓存价，以及订阅 / Coding Plan 的月费和 5 小时、周、月额度。网页会员不是 API token。" },
  { href: "/api-transit", index: "04", title: "中转 API", body: "按模型和分组看充值倍率、模型倍率、综合倍率、上游和 7 日可用率。全站最低倍率不够用来做决定。" },
];

export function HomeView() {
  const { sp, set } = useQueryPatch();
  const product = sp.get("product") ?? "chatgpt-plus";
  const state = useApi<CompareBoard>(`/api/v1/compare?product=${product}`);

  return (
    <Shell>
      <section className="radar-wash rounded-3xl px-5 py-8 md:px-8 md:py-12">
        <p className="text-sm text-primary">信息对照，不是商店</p>
        <h1 className="mt-2 max-w-3xl text-3xl font-semibold tracking-tight md:text-5xl">你现在要买什么？</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground md:text-base">
          先选路径。官方价、卡网、官方 API 和中转站的价格不能放在同一把尺子上硬比，除非你先看清库存、汇率、额度和上游。
        </p>
      </section>
      <section className="mt-6 grid gap-3 md:grid-cols-2">
        {PATHS.map((item) => (
          <Link key={item.href} href={item.href} className="rounded-2xl bg-card p-4 ring-1 ring-foreground/10 transition hover:ring-primary/40">
            <p className="text-xs text-primary">{item.index}</p>
            <h2 className="mt-1 text-lg font-semibold">{item.title}</h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">{item.body}</p>
          </Link>
        ))}
      </section>
      <section className="mt-10">
        <div className="mb-3 flex flex-wrap gap-2">
          {PRODUCTS.map((item) => (
            <ButtonLike key={item.key} active={product === item.key} onClick={() => set({ product: item.key })}>
              {item.label}
            </ButtonLike>
          ))}
          <Link href={`/compare?product=${product}`} className="self-center text-sm underline">打开完整对照</Link>
        </div>
        {state.status === "loading" ? <LoadingBlock label="正在排三列示例价" /> : null}
        {state.status === "error" ? <ErrorBlock message={state.error || "加载失败"} onRetry={state.reload} /> : null}
        {state.status === "ready" && state.data ? <CompareBoardView board={state.data} /> : null}
      </section>
      <section className="mt-10 grid gap-3 md:grid-cols-3">
        {[
          ["来源要能回看", "保留店铺或厂商名、标题和原链接。示例链接指向 example.com，不会把你送到真店。"],
          ["时间和库存分开看", "有货最低价忽略缺货。超过阈值的价格会标成过期，不能当成可买价。"],
          ["缺数据就写未披露", "充值倍率、缓存、退款规则没写出来时，不补一个好看的数字。"],
        ].map(([title, body]) => (
          <article key={title} className="rounded-2xl border p-4">
            <h2 className="font-medium">{title}</h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">{body}</p>
          </article>
        ))}
      </section>
      <section className="mt-10">
        <h2 className="text-xl font-semibold">买之前先看这几条</h2>
        <div className="mt-3 divide-y rounded-2xl border">
          {homeFaqs.map((item) => (
            <details key={item.q} className="p-4">
              <summary className="cursor-pointer font-medium">{item.q}</summary>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{item.a}</p>
            </details>
          ))}
        </div>
      </section>
    </Shell>
  );
}

function ButtonLike({ active, children, onClick }: { active: boolean; children: React.ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active} className={`rounded-full px-3 py-1.5 text-sm ${active ? "bg-primary text-primary-foreground" : "bg-muted"}`}>
      {children}
    </button>
  );
}
