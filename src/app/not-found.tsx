import { ArrowLeftIcon, CompassIcon } from "lucide-react";
import Link from "next/link";

import { Shell } from "@/components/page-intro";

export default function NotFound() {
  return (
    <Shell>
      <div className="card-surface mx-auto my-12 max-w-lg p-8 text-center">
        <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <CompassIcon className="size-6" aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-2xl font-bold tracking-tight text-foreground">这个页面不存在</h1>
        <p className="mt-2 text-sm text-muted-foreground">回到首页，重新选择一条透明比价路径。</p>
        <Link
          href="/"
          className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
        >
          <ArrowLeftIcon className="size-4" aria-hidden="true" />
          <span>回到首页</span>
        </Link>
      </div>
    </Shell>
  );
}
