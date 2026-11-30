import { AlertCircleIcon, InboxIcon, RefreshCwIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

export function LoadingBlock({ label = "正在读取示例数据" }: { label?: string }) {
  return (
    <div role="status" className="space-y-3" aria-live="polite">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <span className="size-2 animate-pulse rounded-full bg-primary" aria-hidden="true" />
        <span>{label}</span>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        <div className="h-36 animate-pulse rounded-2xl border border-border/60 bg-card/80" />
        <div className="h-36 animate-pulse rounded-2xl border border-border/60 bg-card/80" />
        <div className="h-36 animate-pulse rounded-2xl border border-border/60 bg-card/80" />
      </div>
    </div>
  );
}

export function ErrorBlock({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex items-start gap-3 rounded-2xl border border-destructive/30 bg-destructive/6 p-5">
      <AlertCircleIcon className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-foreground">这次没有加载出来</p>
        <p className="mt-1 text-sm text-muted-foreground">{message}</p>
        {onRetry ? (
          <Button className="mt-3" variant="outline" size="sm" onClick={onRetry}>
            <RefreshCwIcon className="size-3.5" aria-hidden="true" />
            再试一次
          </Button>
        ) : null}
      </div>
    </div>
  );
}

export function EmptyBlock({ title, body, action }: { title: string; body: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-2 rounded-2xl border border-dashed border-border bg-card/60 p-6 sm:p-8">
      <div className="flex size-10 items-center justify-center rounded-xl bg-muted text-muted-foreground">
        <InboxIcon className="size-5" aria-hidden="true" />
      </div>
      <p className="mt-1 text-base font-semibold text-foreground">{title}</p>
      <p className="max-w-xl text-sm leading-6 text-muted-foreground">{body}</p>
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
