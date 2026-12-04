import { checkAndConsumeQuota, tripCircuit } from "./circuitBreaker.js";

export const DEFAULT_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36";

export const STEAM_MATURE_HEADERS: Record<string, string> = {
  "User-Agent": DEFAULT_USER_AGENT,
  Accept: "text/html,application/json,text/plain,*/*",
  "Accept-Language": "ru-RU,ru;q=0.9,en-US;q=0.8,en;q=0.7",
  Cookie:
    "birthtime=568022401; lastagecheckage=1-January-1988; wants_mature_content=1; mature_content=1",
};

export interface SafeFetchOptions {
  headers?: Record<string, string>;
  timeoutMs?: number;
  matureCookies?: boolean;
}

export interface SafeFetchResult {
  ok: boolean;
  status: number;
  rateLimited: boolean;
  quotaReason?: "circuit_open" | "minute_limit" | "day_limit";
  response?: Response;
}

export async function safeFetch(
  url: string,
  options: SafeFetchOptions = {},
): Promise<SafeFetchResult> {
  const parsedUrl = new URL(url);
  const hostname = parsedUrl.hostname.toLowerCase();

  const quota = await checkAndConsumeQuota(hostname);
  if (!quota.allowed) {
    return {
      ok: false,
      status: 429,
      rateLimited: true,
      quotaReason: quota.reason,
    };
  }

  const timeoutMs = options.timeoutMs ?? 6000;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);

  const headers: Record<string, string> = {
    "User-Agent": DEFAULT_USER_AGENT,
    ...(options.matureCookies ? STEAM_MATURE_HEADERS : {}),
    ...(options.headers ?? {}),
  };

  try {
    const response = await fetch(url, { headers, signal: ctrl.signal });
    if (response.status === 429) {
      await tripCircuit(hostname);
      return { ok: false, status: 429, rateLimited: true, response };
    }
    return {
      ok: response.ok,
      status: response.status,
      rateLimited: false,
      response,
    };
  } catch {
    return { ok: false, status: 0, rateLimited: false };
  } finally {
    clearTimeout(timer);
  }
}

export async function safeFetchJson<T>(
  url: string,
  options: SafeFetchOptions = {},
): Promise<{ data: T | null; status: number; rateLimited: boolean }> {
  const res = await safeFetch(url, options);
  if (!res.ok || !res.response) {
    return { data: null, status: res.status, rateLimited: res.rateLimited };
  }
  try {
    const data = (await res.response.json()) as T;
    return { data, status: res.status, rateLimited: false };
  } catch {
    return { data: null, status: res.status, rateLimited: false };
  }
}

export async function safeFetchText(
  url: string,
  options: SafeFetchOptions = {},
): Promise<{ text: string; status: number; rateLimited: boolean }> {
  const res = await safeFetch(url, options);
  if (!res.ok || !res.response) {
    return { text: "", status: res.status, rateLimited: res.rateLimited };
  }
  try {
    const text = await res.response.text();
    return { text, status: res.status, rateLimited: false };
  } catch {
    return { text: "", status: res.status, rateLimited: false };
  }
}
