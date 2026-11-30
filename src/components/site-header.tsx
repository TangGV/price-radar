"use client";

import { MenuIcon, MoonIcon, SearchIcon, SunIcon } from "lucide-react";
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

export const NAV = [
  { href: "/channels", label: "卡网订阅" },
  { href: "/official-prices", label: "官方订阅" },
  { href: "/official-api", label: "官方 API" },
  { href: "/api-transit", label: "中转 API" },
  { href: "/compare", label: "三列对照" },
  { href: "/calculator", label: "成本计算" },
  { href: "/pk", label: "并排 PK" },
  { href: "/guides", label: "购买指南" },
];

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
    <header className="border-b bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4">
        <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <RadarMark />
          <span>{brand.name}</span>
          <span className="hidden text-xs font-normal text-muted-foreground sm:inline">{brand.nameEn}</span>
        </Link>
        <nav className="ml-4 hidden items-center gap-1 lg:flex" aria-label="模块">
          {NAV.slice(0, 4).map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`rounded-lg px-2.5 py-1.5 text-sm ${pathname.startsWith(item.href) ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1.5">
          <Button variant="outline" size="sm" onClick={() => setOpen(true)} aria-label="搜索全部模块">
            <SearchIcon />
            <span className="hidden sm:inline">搜索</span>
          </Button>
          <div className="flex rounded-lg border p-0.5" role="group" aria-label="显示货币">
            {(["CNY", "USD"] as const).map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={currency === item}
                onClick={() => setCurrency(item)}
                className={`rounded-md px-2 py-1 text-xs font-medium ${currency === item ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
              >
                {item === "CNY" ? "人民币" : "美元"}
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
                <SheetTitle>模块</SheetTitle>
              </SheetHeader>
              <div className="flex flex-col gap-1 px-4">
                {NAV.map((item) => (
                  <Link key={item.href} href={item.href} className="rounded-lg px-2 py-2 text-sm hover:bg-muted">
                    {item.label}
                  </Link>
                ))}
                <Link href="/benchmarks" className="rounded-lg px-2 py-2 text-sm hover:bg-muted">
                  对标说明
                </Link>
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
          <CommandInput placeholder="搜 Plus、Claude、中转站或指南里的商品名" value={q} onValueChange={setQ} />
          <CommandList>
            {error ? <CommandEmpty>{error}</CommandEmpty> : null}
            {!error && q && hits.length === 0 ? <CommandEmpty>没有匹配的示例条目</CommandEmpty> : null}
            <CommandGroup heading="示例数据">
              {hits.map((hit) => (
                <CommandItem
                  key={hit.id}
                  value={hit.id}
                  onSelect={() => {
                    onOpenChange(false);
                    router.push(hit.href);
                  }}
                >
                  <span className="text-xs text-muted-foreground">{hit.module}</span>
                  <span className="truncate">{hit.title}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}

function RadarMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 32 32" className="size-7">
      <rect width="32" height="32" rx="9" className="fill-primary" />
      <circle cx="16" cy="16" r="8" fill="none" stroke="currentColor" className="text-primary-foreground" strokeWidth="1.4" />
      <circle cx="16" cy="16" r="3.5" fill="none" stroke="currentColor" className="text-primary-foreground" strokeWidth="1.4" />
      <circle cx="16" cy="16" r="1.3" className="fill-primary-foreground" />
    </svg>
  );
}
