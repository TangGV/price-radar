"use client";

import { ArrowUpRightIcon, MenuIcon, MoonIcon, SearchIcon, SunIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

import { useCurrency } from "@/components/providers";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { brand } from "@/lib/brand";
import type { SearchHit } from "@/lib/types";
import { cn } from "@/lib/utils";

export const PRIMARY_NAV = [
  { href: "/channels", label: "卡网" },
  { href: "/official-prices", label: "官方订阅" },
  { href: "/official-api", label: "官方 API" },
  { href: "/api-transit", label: "中转 API" },
];

export const NAV = PRIMARY_NAV;

export function SiteHeader() {
  const pathname = usePathname();
  const { currency, setCurrency, fx } = useCurrency();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const typing = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
      if ((event.key === "k" && (event.metaKey || event.ctrlKey)) || (event.key === "/" && !typing)) {
        event.preventDefault();
        setOpen(true);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <header className="border-b border-border/75 bg-background/90 backdrop-blur-md">
      <div className="mx-auto flex h-13 max-w-7xl items-center gap-2 px-4 sm:px-6">
        <Link href="/" className="group flex shrink-0 items-center gap-2 font-semibold tracking-tight">
          <RadarMark />
          <span className="text-[15px] font-bold text-foreground">{brand.name}</span>
        </Link>

        <nav className="ml-4 hidden items-center gap-1 md:flex" aria-label="主导航">
          {PRIMARY_NAV.map((item) => {
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors whitespace-nowrap",
                  active
                    ? "bg-primary/12 text-primary font-semibold"
                    : "text-muted-foreground hover:bg-muted/80 hover:text-foreground",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="搜索"
            className="inline-flex h-8 items-center gap-2 rounded-lg border border-border/80 bg-card px-2.5 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
          >
            <SearchIcon className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">搜索</span>
            <kbd className="hidden rounded border border-border bg-muted/70 px-1 py-0.5 font-mono text-[10px] text-muted-foreground md:inline">
              ⌘K
            </kbd>
          </button>

          <div
            className="flex rounded-lg border border-border/80 bg-muted/50 p-0.5"
            role="group"
            aria-label="显示货币"
            title={fx ? `汇率 1 USD = ¥${fx.rate} (${fx.asOf})` : undefined}
          >
            {(["CNY", "USD"] as const).map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={currency === item}
                onClick={() => setCurrency(item)}
                className={cn(
                  "rounded-md px-2 py-1 text-xs font-semibold transition-all",
                  currency === item
                    ? "bg-primary text-primary-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {item === "CNY" ? "¥" : "$"}
              </button>
            ))}
          </div>

          <Button
            variant="ghost"
            size="icon"
            className="size-8"
            aria-label={mounted && resolvedTheme === "dark" ? "浅色模式" : "深色模式"}
            onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
          >
            {mounted && resolvedTheme === "dark" ? <SunIcon className="size-4" /> : <MoonIcon className="size-4" />}
          </Button>

          <Sheet>
            <SheetTrigger render={<Button variant="ghost" size="icon" className="size-8 md:hidden" aria-label="菜单" />}>
              <MenuIcon className="size-4" />
            </SheetTrigger>
            <SheetContent side="right">
              <SheetHeader>
                <SheetTitle className="flex items-center gap-2">
                  <RadarMark />
                  {brand.name}
                </SheetTitle>
              </SheetHeader>
              <div className="flex flex-col gap-1 px-4 pt-2">
                {PRIMARY_NAV.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "rounded-lg px-3 py-2 text-sm font-medium",
                      pathname.startsWith(item.href) ? "bg-primary/12 text-primary" : "hover:bg-muted",
                    )}
                  >
                    {item.label}
                  </Link>
                ))}
                {fx ? (
                  <div className="mt-4 rounded-xl border border-border/70 bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                    汇率 <span className="num font-mono font-semibold text-foreground">1 USD = ¥{fx.rate}</span>
                  </div>
                ) : null}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
      <SearchDialog open={open} onOpenChange={setOpen} />
    </header>
  );
}

function SearchDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    const query = q.trim();
    if (!query) {
      setHits([]);
      setError("");
      return;
    }
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => {
      fetch(`/api/v1/search?q=${encodeURIComponent(query)}`, { signal: ctrl.signal })
        .then(async (res) => {
          const body = await res.json();
          if (!res.ok) throw new Error(body?.error?.message || "搜索失败");
          setHits(body.data.items as SearchHit[]);
          setError("");
        })
        .catch((err: Error) => {
          if (err.name === "AbortError") return;
          setError(err.message);
        });
    }, 180);
    return () => {
      ctrl.abort();
      window.clearTimeout(timer);
    };
  }, [q, open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogHeader className="sr-only">
        <DialogTitle>搜索</DialogTitle>
        <DialogDescription>检索模型、套餐、卡网与中转。</DialogDescription>
      </DialogHeader>
      <DialogContent className="max-w-xl p-0" showCloseButton>
        <Command shouldFilter={false}>
          <CommandInput placeholder="搜索 Plus、Claude、Gemini、DeepSeek 或店铺…" value={q} onValueChange={setQ} />
          <CommandList>
            {error ? <CommandEmpty>{error}</CommandEmpty> : null}
            {!error && !q ? (
              <div className="px-4 py-5 text-center text-xs text-muted-foreground">
                输入模型、套餐或站点名，例如 <span className="font-mono text-foreground">Plus</span> / <span className="font-mono text-foreground">Claude</span> / <span className="font-mono text-foreground">Gemini</span>
              </div>
            ) : null}
            {!error && q && hits.length === 0 ? <CommandEmpty>无匹配结果</CommandEmpty> : null}
            {hits.length > 0 ? (
              <CommandGroup heading={`结果 (${hits.length})`}>
                {hits.map((hit) => (
                  <CommandItem
                    key={hit.id}
                    value={hit.id}
                    onSelect={() => {
                      onOpenChange(false);
                      router.push(hit.href);
                    }}
                    className="flex items-center justify-between gap-3 py-2"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="shrink-0 rounded bg-primary/10 px-1.5 py-0.5 text-[11px] font-medium text-primary">
                        {hit.module}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-medium text-foreground">{hit.title}</p>
                        {hit.subtitle ? <p className="truncate text-xs text-muted-foreground">{hit.subtitle}</p> : null}
                      </div>
                    </div>
                    <ArrowUpRightIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </CommandItem>
                ))}
              </CommandGroup>
            ) : null}
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}

function RadarMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 32 32" className="size-6.5 shrink-0">
      <rect width="32" height="32" rx="8" className="fill-primary" />
      <circle cx="16" cy="16" r="9.5" fill="none" stroke="currentColor" className="text-primary-foreground/35" strokeWidth="1.3" />
      <circle cx="16" cy="16" r="5.5" fill="none" stroke="currentColor" className="text-primary-foreground/75" strokeWidth="1.4" />
      <line x1="16" y1="16" x2="22.8" y2="9.2" stroke="currentColor" className="text-primary-foreground" strokeWidth="1.7" strokeLinecap="round" />
      <circle cx="16" cy="16" r="1.8" className="fill-primary-foreground" />
    </svg>
  );
}
