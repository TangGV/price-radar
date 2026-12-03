import { AlertCircleIcon, InboxIcon, RefreshCwIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

export function LoadingBlock({ label = "加载中…" }: { label?: string }) {
  return (
    <div role="status" className="space-y-3" aria-live="polite">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <span className="size-2 animate-pulse rounded-full bg-primary" aria-hidden="true" />
        <span>{label}</span>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        <div className="h-32 animate-pulse rounded-2xl border border-border/60 bg-card/80" />
        <div className="h-32 animate-pulse rounded-2xl border border-border/60 bg-card/80" />
        <div className="h-32 animate-pulse rounded-2xl border border-border/60 bg-card/80" />
      </div>
    </div>
  );
}

export function ErrorBlock({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex items-start gap-3 rounded-2xl border border-destructive/30 bg-destructive/6 p-4">
      <AlertCircleIcon className="mt-0.5 size-4.5 shrink-0 text-destructive" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-foreground">加载失败</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{message}</p>
        {onRetry ? (
          <Button className="mt-2.5" variant="outline" size="sm" onClick={onRetry}>
            <RefreshCwIcon className="size-3.5" aria-hidden="true" />
            重试
          </Button>
        ) : null}
      </div>
    </div>
  );
}

export function EmptyBlock({ title, body, action }: { title: string; body: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-1.5 rounded-2xl border border-dashed border-border bg-card/60 p-5 sm:p-6">
      <div className="flex items-center gap-2">
        <InboxIcon className="size-4 text-muted-foreground" aria-hidden="true" />
        <p className="text-sm font-semibold text-foreground">{title}</p>
      </div>
      <p className="max-w-xl text-xs leading-5 text-muted-foreground">{body}</p>
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
