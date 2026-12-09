"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export class ApiError extends Error {
  constructor(message: string, public status: number, public fields: Record<string, string> = {}) {
    super(message);
  }
}

export async function api<T = any>(path: string, method = "GET", data?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/${path}`, {
      method,
      headers: data ? { "content-type": "application/json" } : undefined,
      body: data ? JSON.stringify(data) : undefined,
      cache: "no-store",
    });
  } catch {
    throw new ApiError("No connection. Check your internet and try again.", 0);
  }
  const out = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith("auth/")) window.location.assign(path.startsWith("admin") ? "/admin/login" : "/login");
    throw new ApiError(out.error ?? "Something went wrong. Please try again.", res.status, out.fields);
  }
  return out as T;
}

/** Load data with loading / error state, optional polling, and refresh when the app is reopened. */
export function useApi<T = any>(path: string, poll = 0) {
  const [state, setState] = useState<{ data?: T; error?: string; path?: string }>({});
  const latest = useRef(0);
  const reload = useCallback(async () => {
    const id = ++latest.current;
    try {
      const data = await api<T>(path);
      if (id === latest.current) setState({ data, path });
    } catch (e) {
      // Keep showing the last good data if a background refresh fails.
      if (id === latest.current) setState((s) => (s.path === path && s.data ? s : { error: (e as Error).message, path }));
    }
  }, [path]);

  useEffect(() => {
    reload();
    const onShow = () => document.visibilityState === "visible" && reload();
    document.addEventListener("visibilitychange", onShow);
    window.addEventListener("ao:changed", reload);
    const timer = poll ? setInterval(onShow, poll) : undefined;
    return () => {
      document.removeEventListener("visibilitychange", onShow);
      window.removeEventListener("ao:changed", reload);
      if (timer) clearInterval(timer);
    };
  }, [reload, poll]);

  return { data: state.data, error: state.error, loading: !state.data && !state.error, reload };
}

/** Tell headers and badges to refresh after a change. */
export const changed = () => window.dispatchEvent(new Event("ao:changed"));

/** Busy / error / field-error handling for forms and buttons. */
export function useSubmit() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const lock = useRef(false);
  const run = async (fn: () => Promise<void>) => {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    setError("");
    setFields({});
    try {
      await fn();
      return true;
    } catch (e) {
      setError((e as Error).message);
      if (e instanceof ApiError) setFields(e.fields);
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  const fail = (message: string, fieldErrors: Record<string, string> = {}) => {
    setError(message);
    setFields(fieldErrors);
  };
  const clearField = (key: string) => {
    setFields((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setError("");
  };
  return { busy, error, fields, run, fail, clearField, reset: () => (setError(""), setFields({})) };
}
