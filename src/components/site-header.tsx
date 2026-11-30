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
  { href: "/channels", label: "卡网订阅" },
  { href: "/official-prices", label: "官方订阅" },
  { href: "/official-api", label: "官方 API" },
  { href: "/api-transit", label: "中转 API" },
];

export const TOOL_NAV = [
  { href: "/compare", label: "三列对照" },
  { href: "/calculator", label: "成本计算" },
  { href: "/pk", label: "并排 PK" },
  { href: "/signals", label: "论坛线索" },
  { href: "/guides", label: "指南" },
];

export const NAV = [...PRIMARY_NAV, ...TOOL_NAV.map((item) => (item.href === "/guides" ? { ...item, label: "购买指南" } : item))];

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
    <header className="border-b border-border/80 bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-2 px-4 sm:px-6">
        <Link href="/" className="group flex shrink-0 items-center gap-2.5 font-semibold tracking-tight">
          <RadarMark />
          <div className="flex items-baseline gap-1.5">
            <span className="text-[15px] font-bold text-foreground">{brand.name}</span>
            <span className="hidden font-mono text-[11px] font-medium text-muted-foreground sm:inline">{brand.nameEn}</span>
          </div>
        </Link>

        <nav className="ml-3 hidden items-center gap-0.5 lg:flex" aria-label="核心模块">
          {PRIMARY_NAV.map((item) => {
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-colors whitespace-nowrap",
                  active
                    ? "bg-primary/12 text-primary font-semibold"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                {item.label}
              </Link>
            );
          })}
          <span className="mx-1.5 h-4 w-px bg-border" aria-hidden="true" />
          {TOOL_NAV.map((item) => {
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-lg px-2 py-1.5 text-[13px] font-medium transition-colors whitespace-nowrap",
                  active
                    ? "bg-primary/12 text-primary font-semibold"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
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
            aria-label="搜索全部模块"
            className="inline-flex h-8 items-center gap-2 rounded-lg border border-border/80 bg-card px-2.5 text-xs text-muted-foreground shadow-2xs transition-colors hover:border-primary/40 hover:text-foreground"
          >
            <SearchIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span className="hidden md:inline">搜模型 / 店铺</span>
            <kbd className="hidden rounded border border-border bg-muted/80 px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground xl:inline">
              ⌘K
            </kbd>
          </button>

          {fx ? (
            <span
              title={`汇率口径：${fx.source} (${fx.asOf})`}
              className="num hidden items-center rounded-md bg-muted/70 px-2 py-1 font-mono text-[11px] font-medium text-muted-foreground 2xl:inline-flex"
            >
              $1=¥{fx.rate}
            </span>
          ) : null}

          <div className="flex rounded-lg border border-border/80 bg-muted/50 p-0.5" role="group" aria-label="显示货币">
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
                {item === "CNY" ? "¥ CNY" : "$ USD"}
              </button>
            ))}
          </div>

          <Button
            variant="ghost"
            size="icon"
            aria-label={mounted && resolvedTheme === "dark" ? "切换到浅色" : "切换到深色"}
            onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
          >
            {mounted && resolvedTheme === "dark" ? <SunIcon /> : <MoonIcon />}
          </Button>

          <Sheet>
            <SheetTrigger render={<Button variant="ghost" size="icon" className="lg:hidden" aria-label="打开菜单" />}>
              <MenuIcon />
            </SheetTrigger>
            <SheetContent side="right">
              <SheetHeader>
                <SheetTitle className="flex items-center gap-2">
                  <RadarMark />
                  {brand.name}
                </SheetTitle>
              </SheetHeader>
              <div className="flex flex-col gap-1 px-4">
                <p className="px-2 pb-1 pt-2 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">核心比价</p>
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
                <p className="px-2 pb-1 pt-4 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">工具与说明</p>
                {NAV.slice(4).map((item) => (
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
                <Link href="/benchmarks" className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-muted">
                  对标说明
                </Link>
                {fx ? (
                  <div className="mt-4 rounded-xl border border-border/70 bg-muted/40 px-3 py-2.5 text-xs text-muted-foreground">
                    当前统一汇率：<span className="num font-mono font-semibold text-foreground">1 USD = ¥{fx.rate}</span>
                    <p className="mt-0.5 text-[11px]">{fx.asOf} · {fx.source}</p>
                  </div>
                ) : null}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
      <p className="sr-only">当前汇率 {fx ? `1 美元 = ${fx.rate} 人民币，日期 ${fx.asOf}` : "加载中"}</p>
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
        <DialogDescription>在卡网、官方订阅、官方 API 和中转站之间跳转。</DialogDescription>
      </DialogHeader>
      <DialogContent className="max-w-xl p-0" showCloseButton>
        <Command shouldFilter={false}>
          <CommandInput placeholder="搜 ChatGPT Plus、Claude、中转站、Kiro 或指南…" value={q} onValueChange={setQ} />
          <CommandList>
            {error ? <CommandEmpty>{error}</CommandEmpty> : null}
            {!error && !q ? (
              <div className="px-4 py-6 text-center text-xs text-muted-foreground">
                输入关键词跨模块检索，例如 <span className="font-mono text-foreground">Plus</span>、<span className="font-mono text-foreground">Claude</span>、<span className="font-mono text-foreground">澄海</span>、<span className="font-mono text-foreground">Kiro</span>
              </div>
            ) : null}
            {!error && q && hits.length === 0 ? <CommandEmpty>没有匹配的示例条目</CommandEmpty> : null}
            {hits.length > 0 ? (
              <CommandGroup heading={hits.every((hit) => !hit.research) ? `匹配结果（${hits.length} 条示例数据）` : `匹配结果（${hits.length}，论坛线索不是可买价）`}>
                {hits.map((hit) => (
                  <CommandItem
                    key={hit.id}
                    value={hit.id}
                    onSelect={() => {
                      onOpenChange(false);
                      router.push(hit.href);
                    }}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="shrink-0 rounded-md border border-primary/20 bg-primary/10 px-1.5 py-0.5 text-[11px] font-medium text-primary">
                        {hit.module}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-medium text-foreground">{hit.title}</p>
                        {hit.subtitle ? <p className="truncate text-xs text-muted-foreground">{hit.research ? `非官方 · ${hit.subtitle}` : hit.subtitle}</p> : null}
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
    <svg aria-hidden="true" viewBox="0 0 32 32" className="size-7 shrink-0">
      <rect width="32" height="32" rx="9" className="fill-primary" />
      <circle cx="16" cy="16" r="9.5" fill="none" stroke="currentColor" className="text-primary-foreground/35" strokeWidth="1.3" />
      <circle cx="16" cy="16" r="5.5" fill="none" stroke="currentColor" className="text-primary-foreground/75" strokeWidth="1.4" />
      <line x1="16" y1="16" x2="22.8" y2="9.2" stroke="currentColor" className="text-primary-foreground" strokeWidth="1.7" strokeLinecap="round" />
      <circle cx="16" cy="16" r="1.8" className="fill-primary-foreground" />
    </svg>
  );
}
