"use client";

import { ThemeProvider } from "next-themes";
import { createContext, useContext, useEffect, useState } from "react";

import { TooltipProvider } from "@/components/ui/tooltip";
import type { Currency, FxQuote } from "@/lib/types";

interface CurrencyValue {
  currency: Currency;
  setCurrency: (currency: Currency) => void;
  fx: FxQuote | null;
}

const CurrencyContext = createContext<CurrencyValue>({
  currency: "CNY",
  setCurrency: () => undefined,
  fx: null,
});

export function useCurrency() {
  return useContext(CurrencyContext);
}

export function Providers({ children, initialFx }: { children: React.ReactNode; initialFx?: FxQuote | null }) {
  const [currency, setCurrencyState] = useState<Currency>("CNY");
  const [fx, setFx] = useState<FxQuote | null>(initialFx ?? null);

  useEffect(() => {
    const saved = window.localStorage.getItem("pr-currency");
    if (saved === "CNY" || saved === "USD") setCurrencyState(saved);
    if (initialFx) return;
    const ctrl = new AbortController();
    fetch("/api/v1/fx", { signal: ctrl.signal })
      .then((res) => res.json())
      .then((body) => setFx(body.data as FxQuote))
      .catch(() => undefined);
    return () => ctrl.abort();
  }, [initialFx]);

  function setCurrency(next: Currency) {
    setCurrencyState(next);
    window.localStorage.setItem("pr-currency", next);
  }

  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <CurrencyContext.Provider value={{ currency, setCurrency, fx }}>
        <TooltipProvider>{children}</TooltipProvider>
      </CurrencyContext.Provider>
    </ThemeProvider>
  );
}
