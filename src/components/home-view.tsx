"use client";

import {
  ArrowRightIcon,
  CalculatorIcon,
  ChevronDownIcon,
  ClockIcon,
  Columns3Icon,
  CpuIcon,
  EyeIcon,
  GlobeIcon,
  Link2Icon,
  RadioIcon,
  ScaleIcon,
  ShieldCheckIcon,
  ShoppingBagIcon,
} from "lucide-react";
import Link from "next/link";

import { CompareBoardView } from "@/components/compare-board";
import { Shell } from "@/components/page-intro";
import { useCurrency } from "@/components/providers";
import { ErrorBlock, LoadingBlock } from "@/components/states";
import { useApi } from "@/components/use-api";
import { useQueryPatch } from "@/components/use-query";
import { homeFaqs } from "@/lib/jsonld";
import type { CompareBoard } from "@/lib/types";
import { cn } from "@/lib/utils";

const PRODUCTS = [
  { key: "chatgpt-plus", label: "ChatGPT Plus", vendor: "OpenAI" },
  { key: "claude-pro", label: "Claude Pro", vendor: "Anthropic" },
  { key: "gemini-pro", label: "Gemini Pro", vendor: "Google" },
  { key: "grok-plus", label: "Grok Plus", vendor: "xAI" },
];

const PATHS = [
  {
    href: "/channels",
    index: "01",
    title: "卡网订阅",
    tag: "过滤缺货与过期",
    body: "第三方卡网会员、代充与 CDK。默认仅平台店，拆开看有货最低价与质保最低价。",
    icon: ShoppingBagIcon,
    accent: "text-emerald-600 bg-emerald-500/12 dark:text-emerald-400",
  },
  {
    href: "/official-prices",
    index: "02",
    title: "官方订阅",
    tag: "没有合格来源时留空",
    body: "只放厂商自己的订阅标价。没有合格来源时这一页是空的，不用卡网代充价填上。",
    icon: GlobeIcon,
    accent: "text-sky-600 bg-sky-500/12 dark:text-sky-400",
  },
  {
    href: "/official-api",
    index: "03",
    title: "官方 API",
    tag: "Token ≠ 网页会员",
    body: "按百万 Token 核对输入/输出/缓存单价，单独列出 Coding Plan 与 5 小时/周/月额度。",
    icon: CpuIcon,
    accent: "text-violet-600 bg-violet-500/12 dark:text-violet-400",
  },
  {
    href: "/api-transit",
    index: "04",
    title: "中转 API",
    tag: "综合倍率 + 可用率",
    body: "按模型分组拆解充值倍率 × 模型倍率、上游类型、7 日可用率与披露完整度。",
    icon: RadioIcon,
    accent: "text-amber-600 bg-amber-500/12 dark:text-amber-400",
  },
];

const PILLARS = [
  {
    icon: Link2Icon,
    title: "来源可回看，不做黑盒导购",
    body: "保留店铺/厂商名、原始商品标题和来源链接。示例数据统一指向 example.com，绝不导流到真实店铺。",
  },
  {
    icon: ClockIcon,
    title: "库存与新鲜度硬拦截",
    body: "缺货商品和超过 48 小时的陈旧低价自动排除在最低价之外，并在下方明确列出为什么它没获胜。",
  },
  {
    icon: EyeIcon,
    title: "缺字段直接写「未披露」",
    body: "充值倍率、缓存价格、质保范围或退款规则没写明时，直接扣减披露分，绝不编造好看数字。",
  },
];

export function HomeView({ initialBoard }: { initialBoard?: CompareBoard | null } = {}) {
  const { sp, set } = useQueryPatch();
  const { fx } = useCurrency();
  const product = sp.get("product") ?? "chatgpt-plus";
  const state = useApi<CompareBoard>(`/api/v1/compare?product=${product}`, initialBoard ?? null);

  return (
    <Shell>
      {/* Compact Executive Hero */}
      <section className="radar-wash rounded-3xl border border-border/80 px-5 py-6 shadow-[0_1px_3px_rgba(15,23,42,0.04)] sm:px-8 sm:py-8">
        <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr] lg:items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-card/90 px-3 py-1 text-xs font-semibold text-primary shadow-2xs">
              <ShieldCheckIcon className="size-3.5" aria-hidden="true" />
              <span>信息对照 · 不卖货 · 不为任何店铺背书</span>
            </div>
            <h1 className="mt-3.5 text-2xl font-bold tracking-tight text-foreground sm:text-4xl lg:leading-[1.15]">
              买 AI 之前，先把
              <span className="text-primary">真实底价</span>
              与
              <span className="text-primary">隐性门槛</span>
              看透
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-[15px]">
              把卡网库存、公开 API 现金价和中转额度放在一起看。官方订阅月费没有合格来源时留空，额度价也不当成美元现金。
            </p>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border/80 bg-card/90 px-4 py-3 backdrop-blur-xs">
              <div>
                <p className="text-[11px] font-medium text-muted-foreground">统一换算口径</p>
                <p className="num mt-0.5 font-mono text-base font-bold text-foreground">
                  {fx ? `1 USD = ¥${fx.rate}` : "1 USD = ¥7.15"}
                </p>
              </div>
              <div className="text-right text-[11px] text-muted-foreground">
                <p>默认规则</p>
                <p className="font-medium text-primary">过滤缺货 · 48h 过期</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <Link
                href="/calculator"
                className="group flex items-center justify-between rounded-2xl border border-border/80 bg-card/90 px-3.5 py-2.5 text-xs font-semibold text-foreground transition-all hover:border-primary/45 hover:bg-primary/[0.04]"
              >
                <span className="flex items-center gap-2">
                  <CalculatorIcon className="size-4 text-primary" aria-hidden="true" />
                  Token 算月费
                </span>
                <ArrowRightIcon className="size-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden="true" />
              </Link>
              <Link
                href="/pk"
                className="group flex items-center justify-between rounded-2xl border border-border/80 bg-card/90 px-3.5 py-2.5 text-xs font-semibold text-foreground transition-all hover:border-primary/45 hover:bg-primary/[0.04]"
              >
                <span className="flex items-center gap-2">
                  <ScaleIcon className="size-4 text-primary" aria-hidden="true" />
                  三列并排 PK
                </span>
                <ArrowRightIcon className="size-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Centerpiece: Live 3-Column Price Radar RIGHT ABOVE THE FOLD */}
      <section className="mt-7">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="热门订阅三列对照">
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
                    "inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-semibold transition-all",
                    active
                      ? "border-primary bg-primary text-primary-foreground shadow-sm"
                      : "border-border/80 bg-card text-foreground hover:border-primary/40 hover:bg-muted/60",
                  )}
                >
                  <span>{item.label}</span>
                  <span
                    className={cn(
                      "hidden text-[11px] font-normal sm:inline",
                      active ? "text-primary-foreground/80" : "text-muted-foreground",
                    )}
                  >
                    {item.vendor}
                  </span>
                </button>
              );
            })}
          </div>
          <Link
            href={`/compare?product=${product}`}
            className="inline-flex items-center gap-1.5 self-start rounded-lg border border-border/80 bg-card px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:text-primary sm:self-auto"
          >
            <Columns3Icon className="size-3.5 text-primary" aria-hidden="true" />
            <span>完整对照 / 研究模式</span>
            <ArrowRightIcon className="size-3.5" aria-hidden="true" />
          </Link>
        </div>

        {state.status === "loading" ? <LoadingBlock label="正在排三列示例价" /> : null}
        {state.status === "error" ? <ErrorBlock message={state.error || "加载失败"} onRetry={state.reload} /> : null}
        {state.status === "ready" && state.data ? <CompareBoardView board={state.data} /> : null}
      </section>

      {/* 4 Core Entry Modules (4-Column Bento on Desktop) */}
      <section className="mt-10">
        <div className="mb-4 flex items-baseline justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-foreground">按购买路径进入详细榜单</h2>
            <p className="text-xs text-muted-foreground">四类渠道规则不同，按你的使用方式直接切入</p>
          </div>
          <Link href="/guides" className="text-xs font-semibold text-primary hover:underline">
            不确定怎么选？先看购买指南 →
          </Link>
        </div>
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {PATHS.map((item) => {
            const Icon = item.icon;
            return (
              <Link key={item.href} href={item.href} className="card-interactive group flex flex-col p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className={cn("flex size-9 items-center justify-center rounded-xl", item.accent)}>
                    <Icon className="size-4.5" aria-hidden="true" />
                  </span>
                  <span className="font-mono text-xs font-semibold text-muted-foreground/70">{item.index}</span>
                </div>
                <h3 className="mt-3 flex items-center justify-between text-base font-bold text-foreground">
                  <span>{item.title}</span>
                  <ArrowRightIcon className="size-4 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary" aria-hidden="true" />
                </h3>
                <span className="mt-1.5 inline-flex w-fit rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground/80">
                  {item.tag}
                </span>
                <p className="mt-2.5 text-xs leading-5 text-muted-foreground">{item.body}</p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 3 Hard-Rule Trust Pillars */}
      <section className="mt-10">
        <h2 className="mb-3.5 text-lg font-bold tracking-tight text-foreground">本站坚持的三条比价硬口径</h2>
        <div className="grid gap-3.5 md:grid-cols-3">
          {PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <article key={pillar.title} className="card-surface p-5">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <h3 className="text-sm font-bold text-foreground">{pillar.title}</h3>
                </div>
                <p className="mt-2.5 text-xs leading-6 text-muted-foreground">{pillar.body}</p>
              </article>
            );
          })}
        </div>
      </section>

      {/* FAQ Accordion */}
      <section className="mt-10">
        <h2 className="text-lg font-bold tracking-tight text-foreground">掏钱前先核对这几个问题</h2>
        <div className="card-surface mt-3.5 divide-y divide-border/70 overflow-hidden">
          {homeFaqs.map((item) => (
            <details key={item.q} className="group px-5 py-4">
              <summary className="flex list-none items-center justify-between gap-4 text-sm font-semibold text-foreground">
                <span>{item.q}</span>
                <ChevronDownIcon className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180 group-open:text-primary" aria-hidden="true" />
              </summary>
              <p className="mt-2.5 text-sm leading-6 text-muted-foreground">{item.a}</p>
            </details>
          ))}
        </div>
      </section>
    </Shell>
  );
}
