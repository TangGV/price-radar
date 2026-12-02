"use client";

import { useEffect, useRef, useState } from "react";

interface ApiState<T> {
  status: "loading" | "error" | "ready";
  data?: T;
  error?: string;
  reload: () => void;
}

/** A stalled request must never leave the UI on the loading placeholder. */
const REQUEST_TIMEOUT_MS = Number(process.env.NEXT_PUBLIC_FETCH_TIMEOUT_MS ?? 15_000);

/**
 * `initial` is server-rendered catalog data. When the page already shipped the rows,
 * the first paint shows them instead of waiting for a client round trip.
 */
export function useApi<T>(path: string | null, initial?: T | null): ApiState<T> {
  const [nonce, setNonce] = useState(0);
  const initialRef = useRef(initial);
  const firstPath = useRef(path);
  const [state, setState] = useState<Omit<ApiState<T>, "reload">>(() =>
    initial == null ? { status: "loading" } : { status: "ready", data: initial },
  );

  useEffect(() => {
    if (!path) return;
    if (nonce === 0 && path === firstPath.current && initialRef.current != null) return;
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort("timeout"), REQUEST_TIMEOUT_MS);
    setState((prev) => (prev.status === "ready" && prev.data !== undefined ? prev : { status: "loading" }));
    fetch(path, { signal: ctrl.signal })
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) throw new Error(body?.error?.message || "加载失败");
        setState({ status: "ready", data: body.data as T });
      })
      .catch((error: Error) => {
        if (error.name === "AbortError") {
          setState({ status: "error", error: "数据源响应超时。请稍后重试，或回源核对价格。" });
          return;
        }
        setState({ status: "error", error: error.message || "加载失败" });
      })
      .finally(() => window.clearTimeout(timer));
    return () => {
      window.clearTimeout(timer);
      ctrl.abort();
    };
  }, [path, nonce]);

  return { ...state, reload: () => setNonce((value) => value + 1) };
}
