import Link from "next/link";

import { Shell } from "@/components/page-intro";

export default function NotFound() {
  return (
    <Shell>
      <h1 className="text-2xl font-semibold">这个页面不存在</h1>
      <p className="mt-2 text-sm text-muted-foreground">回到首页，重新选一条购买路径。</p>
      <Link href="/" className="mt-4 inline-block underline">回首页</Link>
    </Shell>
  );
}
