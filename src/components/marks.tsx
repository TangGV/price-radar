import { FRESH_LABEL } from "@/lib/labels";
import type { Freshness } from "@/lib/types";
import { cn } from "@/lib/utils";

const tone: Record<Freshness, string> = {
  fresh: "bg-primary/10 text-primary",
  aging: "bg-amber-500/15 text-amber-800 dark:text-amber-200",
  stale: "bg-destructive/10 text-destructive",
  unknown: "bg-muted text-muted-foreground",
};

export function FreshnessBadge({ freshness }: { freshness: Freshness }) {
  return (
    <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium", tone[freshness])}>
      {freshness === "stale" ? "过期，不要当成可买价" : FRESH_LABEL[freshness]}
    </span>
  );
}

export function SampleMark() {
  return (
    <span className="inline-flex items-center rounded-full border border-amber-700/30 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-amber-900 dark:text-amber-100">
      SAMPLE
    </span>
  );
}
