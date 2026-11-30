"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback } from "react";

export function useQueryPatch() {
  const sp = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const set = useCallback((patch: Record<string, string | null>, keepPage = false) => {
    const next = new URLSearchParams(sp.toString());
    for (const [key, value] of Object.entries(patch)) {
      if (!value) next.delete(key);
      else next.set(key, value);
    }
    if (!keepPage) next.delete("page");
    const qs = next.toString();
    if (qs === sp.toString()) return;
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [pathname, router, sp]);

  return { sp, set };
}
