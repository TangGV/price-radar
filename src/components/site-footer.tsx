import { InfoIcon } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";

import { brand, disclaimer } from "@/lib/brand";
import { getPriceDataSource } from "@/lib/mock-source";

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-border/80 bg-card/60">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 text-sm text-muted-foreground sm:px-6 md:grid-cols-[1.5fr_1fr_1fr]">
        <div>
          <div className="flex items-baseline gap-2">
            <p className="text-base font-bold text-foreground">{brand.name}</p>
            <span className="font-mono text-xs text-muted-foreground">{brand.nameEn}</span>
          </div>
          <p className="mt-2.5 max-w-xl text-xs leading-6 text-muted-foreground">{disclaimer}</p>
        </div>
        <div>
          <p className="text-xs font-semibold tracking-wider text-foreground uppercase">四大比价入口</p>
          <ul className="mt-3 space-y-2 text-xs">
            <li><Link href="/channels" className="transition-colors hover:text-primary">卡网订阅 · 平台发卡与质保筛查</Link></li>
            <li><Link href="/official-prices" className="transition-colors hover:text-primary">官方订阅 · 地区低价与支付门槛</Link></li>
            <li><Link href="/official-api" className="transition-colors hover:text-primary">官方 API · Token 价与 Coding Plan</Link></li>
            <li><Link href="/api-transit" className="transition-colors hover:text-primary">中转 API · 综合倍率与披露分</Link></li>
          </ul>
        </div>
        <div>
          <p className="text-xs font-semibold tracking-wider text-foreground uppercase">对比工具与文档</p>
          <ul className="mt-3 space-y-2 text-xs">
            <li><Link href="/compare" className="transition-colors hover:text-primary">三列对照 · 官方 / 可靠 / 任意渠道</Link></li>
            <li><Link href="/calculator" className="transition-colors hover:text-primary">成本计算 · Token 月费实时估算</Link></li>
            <li><Link href="/pk" className="transition-colors hover:text-primary">并排 PK · 最多三列分享对比</Link></li>
            <li><Link href="/guides" className="transition-colors hover:text-primary">购买指南</Link> · <Link href="/benchmarks" className="transition-colors hover:text-primary">对标说明</Link></li>
          </ul>
        </div>
      </div>
    </footer>
  );
}

export async function SampleBanner() {
  await connection();
  const meta = await getPriceDataSource().getMeta();
  const collected = [meta.modules.channels, meta.modules.officialApi, meta.modules.relays].some((item) => item.mode === "collected");
  if (!collected) {
    return (
      <div
        role="status"
        className="border-b border-amber-500/25 bg-amber-50/95 text-amber-950 backdrop-blur dark:border-amber-500/20 dark:bg-amber-950/90 dark:text-amber-100"
      >
        <div className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-1.5 text-xs leading-5 sm:px-6">
          <span className="inline-flex shrink-0 items-center gap-1 rounded bg-amber-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-amber-900 dark:text-amber-200">
            <InfoIcon className="size-3" aria-hidden="true" />
            SAMPLE
          </span>
          <p className="truncate sm:whitespace-normal">
            当前为虚构示例夹具，用来演示库存过滤、过期拦截与未披露标注，不卖货不收款，不能当成可买价格。
          </p>
        </div>
      </div>
    );
  }
  return (
    <div
      role="status"
      className="border-b border-sky-500/25 bg-sky-50/95 text-sky-950 backdrop-blur dark:border-sky-500/20 dark:bg-sky-950/80 dark:text-sky-100"
    >
      <div className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-1.5 text-xs leading-5 sm:px-6">
        <span className="inline-flex shrink-0 items-center gap-1 rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-sky-900 dark:text-sky-100">
          <InfoIcon className="size-3" aria-hidden="true" />
          公开 feed
        </span>
        <p className="truncate sm:whitespace-normal">
          卡网、API 现金价和渠道/额度来自公开 JSON，并带来源与观察时间。官方地区月费仍空白。汇率是示例。额度不能当成美元现金。下单前回源确认。
        </p>
      </div>
    </div>
  );
}
