export function PageIntro({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <header className="mb-6">
      <p className="text-xs font-medium text-primary">{eyebrow}</p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight md:text-3xl">{title}</h1>
      <div className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">{children}</div>
    </header>
  );
}

export function Shell({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto max-w-6xl px-4 py-6 md:py-8">{children}</div>;
}
