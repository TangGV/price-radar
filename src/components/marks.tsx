import {
  AlertTriangleIcon,
  CheckCircle2Icon,
  ClockIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  ShieldOffIcon,
  XCircleIcon,
} from "lucide-react";

import {
  BARRIER_LABEL,
  FRESH_LABEL,
  STOCK_LABEL,
  TIER_LABEL,
  UPSTREAM_LABEL,
  WARRANTY_LABEL,
  formatPercent,
} from "@/lib/labels";
import type { ApiPriceLayer, Freshness, PayBarrier, Provenance, QualityTier, QuotedAmount, StockStatus, UpstreamType, WarrantyScope } from "@/lib/types";
import { cn } from "@/lib/utils";

const freshnessTone: Record<Freshness, string> = {
  fresh: "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  aging: "border-amber-500/30 bg-amber-500/12 text-amber-800 dark:text-amber-300",
  stale: "border-destructive/30 bg-destructive/12 text-destructive",
  unknown: "border-border bg-muted text-muted-foreground",
};

const freshnessDot: Record<Freshness, string> = {
  fresh: "bg-emerald-500",
  aging: "bg-amber-500",
  stale: "bg-destructive",
  unknown: "bg-muted-foreground/60",
};

export function FreshnessBadge({ freshness, compact = false }: { freshness: Freshness; compact?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        freshnessTone[freshness],
      )}
    >
      {freshness === "stale" ? (
        <ClockIcon className="size-3 shrink-0" aria-hidden="true" />
      ) : (
        <span className={cn("size-1.5 shrink-0 rounded-full", freshnessDot[freshness])} aria-hidden="true" />
      )}
      {freshness === "stale" && !compact ? "已过期 · 勿当可买价" : FRESH_LABEL[freshness]}
    </span>
  );
}

export function ProvenanceBadge({ provenance, className }: { provenance?: Provenance; className?: string }) {
  if (!provenance || provenance.kind === "sample") return null;
  const when = provenance.observedAt ? provenance.observedAt.slice(0, 16).replace("T", " ") : "";
  return (
    <span
      title={provenance.note}
      className={cn(
        "inline-flex items-center rounded-md border border-sky-500/30 bg-sky-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-sky-800 dark:text-sky-200",
        className,
      )}
    >
      采集 · {provenance.sourceSite ?? "公开来源"}
      {when ? ` · ${when}Z` : ""}
    </span>
  );
}

export function DataMark({ sample, provenance, className }: { sample: boolean; provenance?: Provenance; className?: string }) {
  if (sample) return <SampleMark className={className} />;
  return <ProvenanceBadge provenance={provenance} className={className} />;
}

const LAYER_LABEL: Record<ApiPriceLayer, string> = {
  sample: "示例",
  official_cash: "厂商现金价",
  inference_cash: "推理云现金价",
  openrouter_sync: "OpenRouter 同步价",
};

export function PriceLayerBadge({ layer }: { layer?: ApiPriceLayer }) {
  if (!layer || layer === "sample") return null;
  return (
    <span className="inline-flex items-center rounded-md border border-violet-500/30 bg-violet-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-violet-800 dark:text-violet-200">
      {LAYER_LABEL[layer]}
    </span>
  );
}

export function formatQuoted(quote: QuotedAmount | null | undefined): string {
  if (!quote) return "未披露";
  if (quote.unit === "usd_per_mtok") return `$${quote.amount} / 1M`;
  if (quote.unit === "cny_per_mtok") return `¥${quote.amount} / 1M`;
  if (quote.unit === "usd_credit") return `${quote.amount} USD_CREDIT`;
  return `${quote.amount} CNY_CREDIT`;
}

export function SampleMark({ className }: { className?: string }) {
  return (
    <span
      title="虚构示例数据，非真实可买价格"
      className={cn(
        "inline-flex items-center rounded-md border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-amber-800 uppercase dark:border-amber-400/30 dark:text-amber-200",
        className,
      )}
    >
      SAMPLE
    </span>
  );
}

export function StockBadge({ stock }: { stock: StockStatus }) {
  if (stock === "in_stock") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
        <CheckCircle2Icon className="size-3" aria-hidden="true" />
        {STOCK_LABEL[stock]}
      </span>
    );
  }
  if (stock === "out_of_stock") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-destructive/30 bg-destructive/10 px-2 py-0.5 text-xs font-medium text-destructive">
        <XCircleIcon className="size-3" aria-hidden="true" />
        {STOCK_LABEL[stock]}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-border bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
      {STOCK_LABEL[stock]}
    </span>
  );
}

export function WarrantyBadge({ scope, days }: { scope: WarrantyScope; days?: number | null }) {
  const strong = scope === "subscription" || scope === "ban";
  const weak = scope === "first_login";
  const suffix = days ? ` ${days}天` : "";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        strong && "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
        weak && "border-amber-500/35 bg-amber-500/12 text-amber-800 dark:text-amber-300",
        !strong && !weak && "border-border bg-muted text-muted-foreground",
      )}
    >
      {strong ? (
        <ShieldCheckIcon className="size-3 shrink-0" aria-hidden="true" />
      ) : weak ? (
        <ShieldAlertIcon className="size-3 shrink-0" aria-hidden="true" />
      ) : (
        <ShieldOffIcon className="size-3 shrink-0" aria-hidden="true" />
      )}
      {WARRANTY_LABEL[scope]}
      {suffix}
    </span>
  );
}

const tierTone: Record<QualityTier, string> = {
  preferred: "border-emerald-500/30 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
  good: "border-sky-500/30 bg-sky-500/12 text-sky-700 dark:text-sky-300",
  usable: "border-border bg-muted/80 text-foreground",
  low_sample: "border-amber-500/35 bg-amber-500/12 text-amber-800 dark:text-amber-300",
  unmonitored: "border-border bg-muted text-muted-foreground",
  stale: "border-destructive/30 bg-destructive/12 text-destructive",
};

export function TierBadge({ tier }: { tier: QualityTier }) {
  return (
    <span className={cn("inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold whitespace-nowrap", tierTone[tier])}>
      {TIER_LABEL[tier]}
    </span>
  );
}

const upstreamTone: Record<UpstreamType, string> = {
  official_relay: "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  cloud: "border-sky-500/25 bg-sky-500/10 text-sky-700 dark:text-sky-300",
  subscription_to_api: "border-amber-500/30 bg-amber-500/12 text-amber-800 dark:text-amber-300",
  kiro_or_ide: "border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-300",
  reverse: "border-destructive/30 bg-destructive/10 text-destructive",
  undisclosed: "border-border bg-muted text-muted-foreground",
};

export function UpstreamBadge({ upstream }: { upstream: UpstreamType }) {
  return (
    <span className={cn("inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap", upstreamTone[upstream])}>
      {UPSTREAM_LABEL[upstream]}
    </span>
  );
}

export function BarrierPills({ barriers }: { barriers: PayBarrier[] }) {
  if (!barriers.length) {
    return <span className="text-xs text-muted-foreground">门槛未单列</span>;
  }
  return (
    <div className="flex flex-wrap gap-1.5">
      {barriers.map((barrier) => (
        <span
          key={barrier}
          className="inline-flex items-center rounded-md border border-amber-500/25 bg-amber-500/8 px-2 py-0.5 text-[11px] font-medium text-amber-900 dark:border-amber-400/25 dark:text-amber-200"
        >
          {BARRIER_LABEL[barrier]}
        </span>
      ))}
    </div>
  );
}

export function DisclosureMeter({ score }: { score: number }) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const barTone =
    clamped >= 80
      ? "bg-emerald-500"
      : clamped >= 55
        ? "bg-amber-500"
        : "bg-destructive";
  const textTone =
    clamped >= 80
      ? "text-emerald-700 dark:text-emerald-300"
      : clamped >= 55
        ? "text-amber-800 dark:text-amber-300"
        : "text-destructive";
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-muted">
        <div className={cn("h-full rounded-full transition-all", barTone)} style={{ width: `${clamped}%` }} />
      </div>
      <span className={cn("num text-xs font-semibold", textTone)}>{clamped}</span>
    </div>
  );
}

export function AvailabilityStat({
  availability,
  sampleSize,
}: {
  availability: number | null;
  sampleSize: number | null;
}) {
  const lowSample = sampleSize != null && sampleSize < 20;
  const pctTone =
    availability == null
      ? "text-muted-foreground"
      : availability >= 0.96
        ? "text-emerald-700 dark:text-emerald-300"
        : availability >= 0.9
          ? "text-amber-800 dark:text-amber-300"
          : "text-destructive";
  return (
    <div className="space-y-0.5">
      <p className={cn("num text-sm font-semibold", pctTone)}>{formatPercent(availability)}</p>
      <p className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
        <span>{sampleSize == null ? "样本量未披露" : `样本 ${sampleSize}`}</span>
        {lowSample ? (
          <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/15 px-1 py-0.5 text-[10px] font-medium text-amber-800 dark:text-amber-300">
            <AlertTriangleIcon className="size-2.5" aria-hidden="true" />
            不足
          </span>
        ) : null}
      </p>
    </div>
  );
}

export function FilterChip({
  active,
  children,
  onClick,
  tone = "primary",
}: {
  active: boolean;
  children: React.ReactNode;
  onClick: () => void;
  tone?: "primary" | "danger";
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-all duration-150 focus-visible:ring-2 focus-visible:ring-ring sm:text-sm",
        active && tone === "primary" && "border-primary bg-primary text-primary-foreground shadow-xs",
        active && tone === "danger" && "border-destructive bg-destructive text-white shadow-xs",
        !active && "border-border/80 bg-card text-muted-foreground hover:border-foreground/25 hover:bg-muted/70 hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

export function SectionNotice({
  tone = "warn",
  title,
  children,
  className,
}: {
  tone?: "warn" | "danger" | "info";
  title?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs leading-5 sm:text-sm",
        tone === "warn" && "border-amber-500/35 bg-amber-500/10 text-amber-950 dark:text-amber-100",
        tone === "danger" && "border-destructive/35 bg-destructive/10 text-destructive",
        tone === "info" && "border-primary/25 bg-primary/8 text-foreground",
        className,
      )}
    >
      <AlertTriangleIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        {title ? <p className="font-semibold">{title}</p> : null}
        <div className={title ? "mt-0.5 opacity-90" : undefined}>{children}</div>
      </div>
    </div>
  );
}
