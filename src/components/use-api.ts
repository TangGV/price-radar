"use client";

import { useEffect, useState } from "react";

interface ApiState<T> {
  status: "loading" | "error" | "ready";
  data?: T;
  error?: string;
  isFetching: boolean;
  reload: () => void;
}

const CACHE_TTL_MS = 30_000;
const responseCache = new Map<string, { data: unknown; at: number }>();
const inflightPrefetch = new Set<string>();

export function prefetchApi(path: string) {
  if (readCached(path) !== undefined || inflightPrefetch.has(path)) return;
  inflightPrefetch.add(path);
  fetch(path)
    .then(async (res) => {
      if (!res.ok) return;
      const body = await res.json();
      if (body?.data !== undefined) {
        responseCache.set(path, { data: body.data, at: Date.now() });
      }
    })
    .catch(() => undefined)
    .finally(() => inflightPrefetch.delete(path));
}

function readCached<T>(path: string | null): T | undefined {
  if (!path) return undefined;
  const hit = responseCache.get(path);
  if (!hit) return undefined;
  if (Date.now() - hit.at > CACHE_TTL_MS) {
    responseCache.delete(path);
    return undefined;
  }
  return hit.data as T;
}

export function useApi<T>(path: string | null): ApiState<T> {
  const [nonce, setNonce] = useState(0);
  const [state, setState] = useState<{
    status: "loading" | "error" | "ready";
    data?: T;
    error?: string;
    isFetching: boolean;
  }>(() => {
    const cached = readCached<T>(path);
    if (cached !== undefined) return { status: "ready", data: cached, isFetching: false };
    return { status: "loading", isFetching: Boolean(path) };
  });

  useEffect(() => {
    if (!path) return;
    const cached = nonce === 0 ? readCached<T>(path) : undefined;
    if (cached !== undefined) {
      setState({ status: "ready", data: cached, error: undefined, isFetching: false });
      return;
    }

    const ctrl = new AbortController();
    setState((prev) => ({
      status: prev.data !== undefined ? "ready" : "loading",
      data: prev.data,
      error: undefined,
      isFetching: true,
    }));

    fetch(path, { signal: ctrl.signal })
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) throw new Error(body?.error?.message || "加载失败");
        responseCache.set(path, { data: body.data, at: Date.now() });
        setState({ status: "ready", data: body.data as T, error: undefined, isFetching: false });
      })
      .catch((error: Error) => {
        if (error.name === "AbortError") return;
        setState((prev) => ({
          status: "error",
          data: prev.data,
          error: error.message || "加载失败",
          isFetching: false,
        }));
      });
    return () => ctrl.abort();
  }, [path, nonce]);

  return { ...state, reload: () => setNonce((value) => value + 1) };
}
