// Talks to the Aqua Origin server. The farmer is identified only by the session token.
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

export const BASE_URL = (process.env.EXPO_PUBLIC_API_URL ?? "").replace(/\/+$/, "");
const KEY = "ao_token";
const web = Platform.OS === "web"; // the web build is only used for testing

let token: string | null = null;
let onSignedOut = () => {};
export const setSignedOutHandler = (fn: () => void) => { onSignedOut = fn; };

export async function loadToken() {
  token = web ? globalThis.localStorage?.getItem(KEY) ?? null : await SecureStore.getItemAsync(KEY);
  return token;
}
export async function saveToken(value: string | null) {
  token = value;
  if (web) value ? globalThis.localStorage?.setItem(KEY, value) : globalThis.localStorage?.removeItem(KEY);
  else value ? await SecureStore.setItemAsync(KEY, value) : await SecureStore.deleteItemAsync(KEY);
}

export class ApiError extends Error {
  constructor(message: string, public status: number, public fields: Record<string, string> = {}) {
    super(message);
  }
}

export async function api<T = any>(path: string, method = "GET", data?: unknown): Promise<T> {
  if (!BASE_URL && !web) throw new ApiError("The server address is not set. See mobile/.env.example.", 0);
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 15000);
  let res: Response;
  try {
    res = await fetch(`${BASE_URL}/api/${path}`, {
      method,
      credentials: "omit",
      signal: abort.signal,
      headers: {
        "x-aqua-client": "mobile",
        ...(data ? { "content-type": "application/json" } : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: data ? JSON.stringify(data) : undefined,
    });
  } catch {
    throw new ApiError("No connection. Check your internet and try again.", 0);
  } finally {
    clearTimeout(timer);
  }
  const out: any = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith("auth/")) {
      await saveToken(null);
      onSignedOut();
    }
    throw new ApiError(out.error ?? "Something went wrong. Please try again.", res.status, out.fields);
  }
  return out as T;
}

/** Load data, refresh it when the app is reopened, and keep the last good copy if a refresh fails. */
export function useApi<T = any>(path: string, poll = 0) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState("");
  const latest = useRef(0);
  const reload = useCallback(async () => {
    const id = ++latest.current;
    try {
      const out = await api<T>(path);
      if (id === latest.current) { setData(out); setError(""); }
    } catch (e) {
      if (id === latest.current) setError((e as Error).message);
    }
  }, [path]);
  useEffect(() => {
    reload();
    const sub = AppState.addEventListener("change", (s) => s === "active" && reload());
    const timer = poll ? setInterval(reload, poll) : undefined;
    return () => { sub.remove(); if (timer) clearInterval(timer); };
  }, [reload, poll]);
  return { data, error, reload };
}

export function useSubmit() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const lock = useRef(false);
  const run = async (fn: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true); setError(""); setFields({});
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
      if (e instanceof ApiError) setFields(e.fields);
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
  const reset = () => { setError(""); setFields({}); };
  return { busy, error, fields, run, fail, clearField, reset };
}
