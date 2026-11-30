"use client";

import { useEffect, useState } from "react";

interface ApiState<T> {
  status: "loading" | "error" | "ready";
  data?: T;
  error?: string;
  reload: () => void;
}

export function useApi<T>(path: string | null): ApiState<T> {
  const [nonce, setNonce] = useState(0);
  const [state, setState] = useState<Omit<ApiState<T>, "reload">>({ status: "loading" });

  useEffect(() => {
    if (!path) return;
    const ctrl = new AbortController();
    setState({ status: "loading" });
    fetch(path, { signal: ctrl.signal })
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) throw new Error(body?.error?.message || "加载失败");
        setState({ status: "ready", data: body.data as T });
      })
      .catch((error: Error) => {
        if (error.name === "AbortError") return;
        setState({ status: "error", error: error.message || "加载失败" });
      });
    return () => ctrl.abort();
  }, [path, nonce]);

  return { ...state, reload: () => setNonce((value) => value + 1) };
}
