import Link from "next/link";
import { connection } from "next/server";

import { brand, disclaimer } from "@/lib/brand";
import { getPriceDataSource } from "@/lib/mock-source";

const FOOTER_LINKS = [
  { href: "/channels", label: "卡网" },
  { href: "/official-prices", label: "官方订阅" },
  { href: "/official-api", label: "官方 API" },
  { href: "/api-transit", label: "中转 API" },
];

export async function SiteFooter() {
  await connection();
  const meta = await getPriceDataSource().getMeta();
  const collected = [meta.modules.channels, meta.modules.officialApi, meta.modules.relays].some((item) => item.mode === "collected");

  return (
    <footer className="mt-10 border-t border-border/70 bg-card/40">
      <div className="mx-auto flex max-w-7xl flex-col gap-2.5 px-4 py-4 text-xs text-muted-foreground sm:px-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-foreground">{brand.name}</span>
          {!collected ? (
            <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-800 dark:text-amber-200">
              SAMPLE
            </span>
          ) : null}
          <span>{disclaimer}</span>
        </div>
        <nav aria-label="页脚导航" className="flex flex-wrap items-center gap-4">
          {FOOTER_LINKS.map((item) => (
            <Link key={item.href} href={item.href} className="transition-colors hover:text-foreground">
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
