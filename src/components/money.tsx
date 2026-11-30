"use client";

import { useEffect, useState } from "react";

import { convertAmount } from "@/lib/pricing";
import type { Currency } from "@/lib/types";
import { useCurrency } from "@/components/providers";
import { formatMoney } from "@/lib/labels";

export function Money({
  cny,
  usd,
  className,
}: {
  cny?: number | null;
  usd?: number | null;
  className?: string;
}) {
  const { currency, fx } = useCurrency();
  if (cny == null && usd == null) return <span className={className}>未披露</span>;
  const rate = fx?.rate ?? 7.15;
  const amount = displayAmount(cny, usd, currency, rate);
  return <span className={className}>{formatMoney(amount, currency)}</span>;
}

function displayAmount(cny: number | null | undefined, usd: number | null | undefined, currency: Currency, rate: number) {
  if (currency === "CNY") {
    if (cny != null) return cny;
    return convertAmount(usd ?? 0, "USD", "CNY", rate);
  }
  if (usd != null) return usd;
  return convertAmount(cny ?? 0, "CNY", "USD", rate);
}

export function useNow() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => setNow(new Date()), []);
  return now;
}
