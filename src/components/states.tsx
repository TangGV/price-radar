import { Button } from "@/components/ui/button";

export function LoadingBlock({ label = "正在读取示例数据" }: { label?: string }) {
  return (
    <div role="status" className="space-y-3" aria-live="polite">
      <p className="text-sm text-muted-foreground">{label}</p>
      <div className="grid gap-3">
        <div className="h-16 animate-pulse rounded-xl bg-muted" />
        <div className="h-16 animate-pulse rounded-xl bg-muted" />
        <div className="h-16 animate-pulse rounded-xl bg-muted" />
      </div>
    </div>
  );
}

export function ErrorBlock({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4">
      <p className="font-medium">这次没有加载出来</p>
      <p className="mt-1 text-sm text-muted-foreground">{message}</p>
      {onRetry ? (
        <Button className="mt-3" variant="outline" onClick={onRetry}>
          再试一次
        </Button>
      ) : null}
    </div>
  );
}

export function EmptyBlock({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-xl border border-dashed p-6">
      <p className="font-medium">{title}</p>
      <p className="mt-1 text-sm text-muted-foreground">{body}</p>
    </div>
  );
}
