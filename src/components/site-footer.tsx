import Link from "next/link";

import { disclaimer, brand } from "@/lib/brand";

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 text-sm text-muted-foreground md:grid-cols-[1.4fr_1fr]">
        <div>
          <p className="font-medium text-foreground">{brand.name}</p>
          <p className="mt-2 max-w-xl leading-6">{disclaimer}</p>
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-2 md:justify-end">
          <Link href="/guides" className="hover:text-foreground">购买指南</Link>
          <Link href="/benchmarks" className="hover:text-foreground">对标说明</Link>
          <Link href="/compare" className="hover:text-foreground">三列对照</Link>
          <Link href="/calculator" className="hover:text-foreground">成本计算</Link>
        </div>
      </div>
    </footer>
  );
}

export function SampleBanner() {
  return (
    <div role="status" className="border-b border-amber-300 bg-amber-100 text-amber-950 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-50">
      <p className="mx-auto max-w-6xl px-4 py-2 text-xs leading-5 sm:text-sm">
        示例数据 SAMPLE。店铺、链接和价格都是虚构夹具，用来演示库存、过期和未披露状态，不能当成可买价格。
      </p>
    </div>
  );
}
