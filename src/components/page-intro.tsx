export function PageIntro({
  eyebrow,
  title,
  aside,
  children,
}: {
  eyebrow: string;
  title: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <header className="mb-6 border-b border-border/70 pb-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/8 px-2.5 py-0.5 text-xs font-semibold text-primary">
            <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
            {eyebrow}
          </div>
          <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{title}</h1>
          <div className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">{children}</div>
        </div>
        {aside ? <div className="shrink-0">{aside}</div> : null}
      </div>
    </header>
  );
}

export function Shell({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 md:py-8">{children}</div>;
}
